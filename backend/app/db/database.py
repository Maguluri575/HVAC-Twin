from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.config import settings

db_url = settings.database_url.strip()

# Normalize Supabase / Postgres URIs to use installed psycopg v3 driver
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg://", 1)
elif db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg://", 1)

is_sqlite = db_url.startswith("sqlite")

connect_args = {}
engine_kwargs = {"pool_pre_ping": True}

if is_sqlite:
    connect_args = {"check_same_thread": False}
else:
    # SSL + PgBouncer pooler compatibility (works on both port 5432 session & 6543 transaction)
    connect_args = {"sslmode": "require", "prepare_threshold": None}
    engine_kwargs.update({
        "pool_size": 5,
        "max_overflow": 10,
        "pool_recycle": 300,
    })

engine = create_engine(db_url, connect_args=connect_args, **engine_kwargs)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def sync_missing_columns():
    """Safely adds newly introduced login-tracking columns to pre-existing tables."""
    migrations = {
        "users": [
            ("portal", "VARCHAR(30) NOT NULL DEFAULT 'viewer'"),
            ("is_active", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("created_at", "TIMESTAMP"),
            ("last_login_at", "TIMESTAMP"),
        ],
        "hvac_units": [
            ("owner_user_id", "INTEGER"),
        ],
        "sensor_readings": [
            ("user_id", "INTEGER"),
        ],
        "fault_predictions": [
            ("user_id", "INTEGER"),
        ],
        "rul_predictions": [
            ("user_id", "INTEGER"),
        ],
        "risk_assessments": [
            ("user_id", "INTEGER"),
        ],
        "maintenance_records": [
            ("created_by_user_id", "INTEGER"),
        ],
        "alerts": [
            ("acknowledged_by_user_id", "INTEGER"),
            ("acknowledged_at", "TIMESTAMP"),
        ],
        "model_versions": [
            ("trained_by_user_id", "INTEGER"),
        ],
        "simulation_settings": [
            ("updated_by_user_id", "INTEGER"),
            ("updated_at", "TIMESTAMP"),
        ],
    }

    insp = inspect(engine)
    existing_tables = set(insp.get_table_names())
    is_pg = engine.dialect.name == "postgresql"
    existing_cols_map = (
        {}
        if is_pg
        else {t: {c["name"] for c in insp.get_columns(t)} for t in migrations if t in existing_tables}
    )

    with engine.begin() as conn:
        for table, cols in migrations.items():
            if table not in existing_tables:
                continue
            for col_name, col_type in cols:
                if is_pg:
                    conn.execute(text(f"ALTER TABLE public.{table} ADD COLUMN IF NOT EXISTS {col_name} {col_type}"))
                elif col_name not in existing_cols_map.get(table, set()):
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
