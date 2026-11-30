HVAC Predictive Maintenance Dataset Pack

Files:
1. hvac_telemetry.csv - 9,000 sensor/operating records for 5 HVAC units.
2. hvac_fault_labels.csv - fault labels aligned to telemetry timestamps.
3. hvac_failure_rul_history.csv - synthetic degradation trajectories and remaining useful life labels.
4. maintenance_cmms_history.csv - maintenance/work-order history for feedback and recommendation logic.
5. building_environment.csv - outdoor conditions, occupancy and CO2 for contextual modeling.
6. hvac_equipment_metadata.csv - static equipment and installation metadata.

Suggested joins:
- telemetry <-> fault_labels: timestamp + unit_id
- telemetry <-> equipment_metadata: unit_id
- telemetry <-> building_environment: timestamp + building_id (through equipment metadata)
- maintenance <-> telemetry: unit_id + nearest timestamp
- failure_rul_history: unit_id + timestamp / operating_hours

Note: These are synthetic demonstration datasets created for the HVAC predictive-maintenance project.
