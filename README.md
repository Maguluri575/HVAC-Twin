# Explainable Digital Twin and Machine Learning Framework for Intelligent Predictive Maintenance of HVAC Systems

A production-style capstone scaffold for software-only HVAC predictive maintenance. It uses synthetic/replayed telemetry, a FastAPI backend, React/Vite frontend, SQLAlchemy persistence, hybrid rule + ML fault detection, prototype RUL estimation, SHAP explanations, a software Digital Twin, risk scoring, maintenance records and CMMS-style feedback.

## What is honest about this project
- **No physical HVAC hardware is required.** Telemetry is simulated.
- The simulator is clearly labeled **Simulated Real-Time Data**.
- RUL is a **prototype ML estimate**, not a guaranteed physical lifetime.
- The Digital Twin is a software visualization based on telemetry, not a physical twin.
- Risk scores are decision-support indicators, not certified engineering safety assessments.
- Predictions are unavailable until a model is actually trained; the backend never fabricates a trained model.

## Architecture
React + Vite + Tailwind + Recharts
→ FastAPI REST/WebSocket
→ SQLAlchemy (SQLite for zero-config local demo; PostgreSQL supported with DATABASE_URL)
→ pandas/scikit-learn/XGBoost/SHAP
→ local model files

## Quick start

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
set PYTHONPATH=.        # Windows PowerShell: $env:PYTHONPATH='.'
uvicorn app.main:app --reload --port 8000
```

The API seeds:
- admin@hvac.local / admin123
- engineer@hvac.local / engineer123
- viewer@hvac.local / viewer123

### 2. Generate the sample training dataset
From the project root:
```bash
cd backend
python data/sample/generate_sample.py
```
The generated file is `backend/data/sample/hvac_sample.csv`.

Upload that CSV from the Models page after logging in as ADMIN, then click **Train Models**.

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

### 4. Run the real-time demo
1. Log in as admin.
2. Open `/settings` manually if needed: `http://localhost:5173/settings`.
3. Start simulation.
4. Choose `DEGRADATION` or `HIGH_VIBRATION`.
5. Open HVAC Units and select HVAC-003.
6. Watch telemetry, hybrid fault detection, risk and Digital Twin states change.
7. Create a maintenance record from Maintenance.
8. Reset the simulator and repeat.

## API
- POST `/auth/login`
- GET `/me`
- GET `/hvac`
- GET `/hvac/{id}`
- GET `/hvac/{id}/sensor-data`
- GET `/analytics/summary`
- POST `/simulation/start`
- POST `/simulation/stop`
- POST `/simulation/reset`
- POST `/simulation/speed/{1|2|5|10}`
- POST `/simulation/event/{NORMAL|HIGH_VIBRATION|LOW_AIRFLOW|HIGH_TEMPERATURE|PRESSURE_SPIKE|DEGRADATION}`
- POST `/maintenance`
- GET `/alerts`
- POST `/dataset/upload`
- POST `/model/train`
- GET `/model/status`
- WebSocket `/ws/live`

## Dataset format
Required:
`timestamp,equipment_id,temperature,pressure,airflow,vibration,energy_consumption,humidity,cooling_efficiency`

For supervised training also include:
`fault_type,remaining_useful_life`

Optional:
`compressor_status,fan_status,maintenance_history,fault_label,failure_indicator`

## Preprocessing and feature engineering
The backend converts timestamps, coerces numeric sensor fields, handles missing values with conservative fill, sorts by equipment/time, and calculates:
- temperature deviation from 24°C
- pressure deviation from 4.0
- airflow deviation from 350
- vibration rate
- energy efficiency = cooling efficiency / energy consumption

For a formal academic submission, expand the preprocessing module with explicit imputation, duplicate removal, robust outlier detection, scaling and train/validation/test separation, then report those statistics in the UI.

## Hybrid detection
Rules cover high temperature, abnormal pressure, low airflow, high vibration, high energy and low cooling efficiency. If a trained Random Forest exists, its probability is blended with rule abnormality.

XGBoost is included in the requirements and can be added as a second classifier for model comparison. The scaffold intentionally does not claim XGBoost training until implemented/trained.

## RUL
The immediately runnable baseline uses a Random Forest regressor and labels it **RUL Prototype (Random Forest)**. A GRU/LSTM can replace it once a validated sequence dataset and TensorFlow/PyTorch training pipeline are supplied.

## SHAP
When a trained tree classifier and SHAP are available, the equipment page uses `shap.TreeExplainer`. If SHAP cannot execute, the UI explicitly says **Domain contribution proxy (SHAP unavailable)** instead of pretending the proxy is SHAP.

## PostgreSQL
Set:
```env
DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/hvac
SECRET_KEY=replace-with-a-long-random-secret
CORS_ORIGINS=http://localhost:5173
```
and add the PostgreSQL driver to `backend/requirements.txt`.

## Docker
The backend Dockerfile is included. For a full deployment, add a frontend container and PostgreSQL service, then use a production secret and HTTPS reverse proxy.

## Security
JWT authentication, password hashing, protected routes and role checks are included. Change seeded credentials and `SECRET_KEY` for any real deployment. Do not commit `.env`.

## Capstone extension checklist
- Add XGBoost training and side-by-side evaluation.
- Add GRU/LSTM sequence model and RUL confidence intervals.
- Add formal preprocessing statistics endpoint/page.
- Add date-filtered analytics.
- Add alert generation and acknowledgment wiring.
- Add full CMMS feedback ingestion to retraining datasets.
- Add database migrations with Alembic.
- Add automated tests and CI.
- Add Docker Compose with PostgreSQL and frontend.
- Add audit logs and finer-grained permissions.
