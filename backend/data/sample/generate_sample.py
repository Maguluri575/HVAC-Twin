from datetime import datetime, timedelta
import random, math, pandas as pd, numpy as np
random.seed(42)
rows=[]
units=[f"HVAC-{i:03d}" for i in range(1,11)]
faults=["NORMAL","AIRFLOW_FAULT","PRESSURE_FAULT","TEMPERATURE_FAULT","COMPRESSOR_FAULT","FAN_FAULT","EFFICIENCY_FAULT"]
for eid in units:
    for k in range(900):
        ts=datetime(2026,1,1)+timedelta(minutes=10*k)
        deg=k/900
        t=24.5+1.4*deg+random.gauss(0,.35)
        p=4.0+.6*deg+random.gauss(0,.08)
        a=360-75*deg+random.gauss(0,7)
        v=1.8+2.5*deg+random.gauss(0,.15)
        e=9.5+4.5*deg+random.gauss(0,.25)
        h=50+3*math.sin(k/30)+random.gauss(0,1.2)
        ce=.84-.18*deg+random.gauss(0,.015)
        fault="NORMAL"
        if deg>.75:
            fault=random.choices(faults[1:],weights=[2,1,2,1,2,2])[0]
        rul=max(0,45*(1-deg)+random.gauss(0,1.5))
        rows.append([ts,eid,t,p,a,v,e,h,"ON","ON",ce,"","{}".format(fault),1 if fault!="NORMAL" else 0,1 if rul<2 else 0,rul])
df=pd.DataFrame(rows,columns=["timestamp","equipment_id","temperature","pressure","airflow","vibration","energy_consumption","humidity","compressor_status","fan_status","cooling_efficiency","maintenance_history","fault_type","fault_label","failure_indicator","remaining_useful_life"])
df.to_csv("data/sample/hvac_sample.csv",index=False)
print(len(df))
