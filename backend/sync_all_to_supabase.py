import sqlite3
from pathlib import Path
import pandas as pd
from sqlalchemy import text

from app.db.database import Base, engine, sync_missing_columns
import app.db.models  # noqa: F401 - register all 21 ORM models

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
DATASETS_DIR = PROJECT_ROOT / "hvac_all_datasets"
SQLITE_PATH = BACKEND_DIR / "hvac.db"

ID_MAP = {
    "HVAC-01": "HVAC-001",
    "HVAC-02": "HVAC-002",
    "HVAC-03": "HVAC-003",
    "HVAC-04": "HVAC-004",
    "HVAC-05": "HVAC-005",
}


def norm_id(val: str) -> str:
    s = str(val).strip().upper()
    return ID_MAP.get(s, s)


def ensure_units_exist():
    units = [
        ("HVAC-001", "Building A - Floor 1, Room 101 (Daikin VRV-X)"),
        ("HVAC-002", "Building A - Floor 2, Room 201 (Carrier AquaEdge)"),
        ("HVAC-003", "Building A - Floor 3, Room 301 (Trane Sintesis)"),
        ("HVAC-004", "Building B - Floor 1, Room 105 (Mitsubishi City Multi)"),
        ("HVAC-005", "Building B - Floor 2, Room 205 (Johnson Controls YORK)"),
    ]
    with engine.begin() as conn:
        for eid, loc in units:
            conn.execute(
                text(
                    """
                    INSERT INTO public.hvac_units (equipment_id, location)
                    VALUES (:eid, :loc)
                    ON CONFLICT (equipment_id) DO UPDATE SET location = EXCLUDED.location
                    """
                ),
                {"eid": eid, "loc": loc},
            )


def table_row_count(table_name: str) -> int:
    with engine.connect() as conn:
        return conn.execute(text(f"SELECT COUNT(*) FROM public.{table_name}")).scalar_one()


def load_csv_datasets():
    csv_specs = [
        ("hvac_equipment_metadata.csv", "hvac_equipment_metadata", ["installation_date"]),
        ("building_environment.csv", "building_environment", ["timestamp"]),
        ("hvac_telemetry.csv", "dataset_telemetry", ["timestamp"]),
        ("hvac_fault_labels.csv", "dataset_fault_labels", ["timestamp"]),
        ("hvac_failure_rul_history.csv", "dataset_failure_rul_history", ["timestamp"]),
        ("maintenance_cmms_history.csv", "dataset_cmms_history", ["date"]),
    ]

    for filename, table_name, date_cols in csv_specs:
        path = DATASETS_DIR / filename
        if not path.exists():
            print(f"[SKIP] Missing CSV: {path}")
            continue

        existing = table_row_count(table_name)
        if existing > 0:
            print(f"[SKIP] public.{table_name} already has {existing} rows")
            continue

        df = pd.read_csv(path)
        for col in date_cols:
            if col in df.columns:
                df[col] = pd.to_datetime(df[col])

        if "unit_id" in df.columns and "equipment_id" not in df.columns:
            df["equipment_id"] = df["unit_id"].apply(norm_id)

        df.to_sql(
            table_name,
            con=engine,
            schema="public",
            if_exists="append",
            index=False,
            chunksize=1000,
            method="multi",
        )
        print(f"[OK] Loaded {len(df)} rows into public.{table_name}")


def migrate_local_sqlite():
    if not SQLITE_PATH.exists():
        print("[SKIP] No local hvac.db found to migrate.")
        return

    src = sqlite3.connect(str(SQLITE_PATH))
    tables = [
        "users",
        "login_history",
        "activity_audit_logs",
        "user_preferences",
        "uploaded_datasets",
        "sensor_readings",
        "fault_predictions",
        "rul_predictions",
        "risk_assessments",
        "maintenance_records",
        "alerts",
        "model_versions",
        "simulation_settings",
    ]
    try:
        src_tables = {
            r[0]
            for r in src.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        for t in tables:
            if t not in src_tables:
                continue
            existing = table_row_count(t)
            if existing > 0:
                print(f"[SKIP] public.{t} already populated ({existing} rows)")
                continue

            df = pd.read_sql_query(f"SELECT * FROM {t}", src)
            if df.empty:
                print(f"[EMPTY] local {t} has 0 rows")
                continue

            if "id" in df.columns and t != "users":
                df = df.drop(columns=["id"])

            for ts_col in [
                "timestamp",
                "date",
                "training_date",
                "commissioned_at",
                "last_maintenance",
                "created_at",
                "last_login_at",
                "logged_in_at",
                "logged_out_at",
                "acknowledged_at",
                "uploaded_at",
                "updated_at",
            ]:
                if ts_col in df.columns:
                    df[ts_col] = pd.to_datetime(df[ts_col], errors="coerce")

            now_naive = pd.Timestamp.utcnow().tz_localize(None)
            for req_ts in ("created_at", "updated_at", "timestamp", "date", "training_date", "commissioned_at", "logged_in_at", "uploaded_at"):
                if req_ts in df.columns:
                    df[req_ts] = df[req_ts].fillna(now_naive)

            for bool_col in ["acknowledged", "running", "is_active", "revoked"]:
                if bool_col in df.columns:
                    df[bool_col] = df[bool_col].astype(bool)

            tbl_obj = Base.metadata.tables.get(t)
            col_dtypes = (
                {c.name: c.type for c in tbl_obj.columns if c.name in df.columns}
                if tbl_obj is not None
                else None
            )

            for start in range(0, len(df), 2500):
                batch_df = df.iloc[start : start + 2500]
                batch_df.to_sql(
                    t,
                    con=engine,
                    schema="public",
                    if_exists="append",
                    index=False,
                    chunksize=500,
                    method="multi",
                    dtype=col_dtypes,
                )
            if t == "users":
                with engine.begin() as conn:
                    conn.execute(
                        text(
                            "SELECT setval(pg_get_serial_sequence('public.users', 'id'), "
                            "COALESCE((SELECT MAX(id) FROM public.users), 1), true)"
                        )
                    )
            print(f"[OK] Migrated {len(df)} rows from SQLite -> public.{t}")
    finally:
        src.close()


if __name__ == "__main__":
    if engine.dialect.name == "sqlite":
        raise SystemExit(
            "ERROR: DATABASE_URL is still pointing to SQLite. Create backend/.env with your Supabase URI first."
        )

    print("1. Creating/verifying all 21 tables on Supabase...")
    Base.metadata.create_all(bind=engine)
    sync_missing_columns()
    ensure_units_exist()

    print("2. Uploading all 6 historical CSV datasets...")
    load_csv_datasets()

    print("3. Migrating local SQLite login & operational records...")
    migrate_local_sqlite()

    print("Done! All project data is now stored in Supabase.")
