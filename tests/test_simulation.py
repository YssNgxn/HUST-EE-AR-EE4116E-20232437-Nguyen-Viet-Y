"""Regression examples for the default educational network."""
import copy
import unittest
from backend.power_system import load_defaults
from backend.feeder import load_feeder_defaults
from backend.relay import load_relay_defaults
from backend.recloser import load_recloser_defaults
from backend.simulation import run_simulation

def settings():
    return {'schema':'hust-ar-settings-v1','student_id':'20232437',
            'source_config':load_defaults(),'feeder_config':load_feeder_defaults(),
            'fault':{'location_id':'F3','fault_type':'3P','resistance_ohm':0},
            'relay_config':load_relay_defaults(),'recloser_config':load_recloser_defaults()}

def fault(location='F3',nature='permanent',kind='3P',rf=0):
    return {'location_id':location,'nature':nature,'fault_type':kind,'resistance_ohm':rf}

class SimulationTests(unittest.TestCase):
    def test_transient(self):
        r=run_simulation(settings(),fault(nature='transient'))
        self.assertEqual(r['outcome'],'SUCCESSFUL_RECLOSE')
        self.assertEqual(r['final']['shot'],0)
        ar_close=next(e for e in r['events'] if e['device']=='AR' and e['type']=='CLOSE')
        self.assertAlmostEqual(ar_close['time_s'],.57,places=6)
    def test_permanent(self):
        r=run_simulation(settings(),fault())
        self.assertEqual(r['outcome'],'AR_LOCKOUT')
        self.assertEqual(r['final']['shot'],4)
        self.assertTrue(r['final']['closed']['CB-F01'])
        self.assertEqual(sum(e['device']=='AR' and e['type']=='CLOSE' for e in r['events']),3)
    def test_selective_branch(self):
        r=run_simulation(settings(),fault(location='FT2',rf=60))
        self.assertEqual(r['outcome'],'SELECTIVE_FUSE_OPEN')
        self.assertFalse(r['final']['closed']['FCO-2'])
        self.assertTrue(r['final']['closed']['CB-F01'] and r['final']['closed']['AR'])
        self.assertTrue(r['final']['closed']['FCO-1'] and r['final']['closed']['FCO-3'])
    def test_upstream(self):
        r=run_simulation(settings(),fault(location='F0'))
        self.assertEqual(r['outcome'],'FEEDER_BREAKER_OPEN')
        self.assertAlmostEqual(r['duration_s'],.11,places=6)
        self.assertEqual(r['final']['shot'],0)
    def test_sef_block(self):
        r=run_simulation(settings(),fault(location='F4',kind='1P-G',rf=1000))
        self.assertEqual(r['outcome'],'AR_LOCKOUT')
        self.assertEqual(r['final']['ar_trip'],'SEF')
        self.assertTrue(any('Initiation blocked' in e['message'] for e in r['events']))
    def test_hot_settings(self):
        s=settings();s['recloser_config']['dead_times_s'][0]=1
        r=run_simulation(s,fault(nature='transient'))
        ar_close=next(e for e in r['events'] if e['device']=='AR' and e['type']=='CLOSE')
        self.assertAlmostEqual(ar_close['time_s'],1.07,places=6)
        s['recloser_config']['hcl_pickup_a']=1000
        r=run_simulation(s,fault())
        self.assertEqual(r['final']['shot'],1)
        self.assertTrue(any('High-current lockout' in e['message'] for e in r['events']))
    def test_manual_during_deadtime(self):
        r=run_simulation(settings(),fault(),[{'time_s':.2,'action':'ar_open','origin':'SCADA'}])
        self.assertEqual(r['outcome'],'AR_LOCKOUT')
        self.assertFalse(any(e['device']=='AR' and e['type']=='CLOSE' for e in r['events']))
    def test_hlt_during_deadtime(self):
        r=run_simulation(settings(),fault(),[{'time_s':.2,'action':'hlt_on'}])
        self.assertEqual(r['outcome'],'AR_LOCKOUT')
        self.assertTrue(r['final']['hot_line_tag'])
        self.assertTrue(any('blocked pending reclose' in e['message'] for e in r['events']))

if __name__=='__main__': unittest.main()
