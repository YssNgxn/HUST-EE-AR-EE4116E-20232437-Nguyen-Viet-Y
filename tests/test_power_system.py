import copy
import math
import unittest
from backend.power_system import load_defaults, calculate_source


class PowerSystemTests(unittest.TestCase):
    def setUp(self):
        self.cfg = load_defaults()
        self.result = calculate_source(self.cfg)

    def test_default_bus_faults(self):
        for key, expected in [('3P',4943.917462761163),('2P',4281.558116964673),('1P-G',683.0719252185273)]:
            self.assertAlmostEqual(self.result['bus_faults_a'][key],expected,places=7)

    def test_transformer_impedance(self):
        t = self.result['transformer_24kv']
        self.assertAlmostEqual(t['r_ohm'],0.110592,places=9)
        self.assertAlmostEqual(t['magnitude_ohm'],2.4192,places=9)

    def test_equivalent_input_modes(self):
        cfg = copy.deepcopy(self.result['config'])
        cfg['source']['mode'] = 'reactance'
        other = calculate_source(cfg)
        for k in self.result['bus_faults_a']:
            self.assertAlmostEqual(other['bus_faults_a'][k],self.result['bus_faults_a'][k],places=8)

    def test_grounding(self):
        cfg = copy.deepcopy(self.cfg)
        cfg['grounding']['neutral_resistance_ohm'] = 40
        other = calculate_source(cfg)
        self.assertAlmostEqual(other['zero_sequence']['r_ohm'],120.2)
        self.assertLess(other['bus_faults_a']['1P-G'],self.result['bus_faults_a']['1P-G'])
        self.assertEqual(other['bus_faults_a']['3P'],self.result['bus_faults_a']['3P'])

    def test_base_independence(self):
        cfg = copy.deepcopy(self.cfg)
        cfg['base_mva'] = 50
        other = calculate_source(cfg)
        self.assertEqual(other['bus_faults_a'],self.result['bus_faults_a'])
        self.assertAlmostEqual(other['positive_sequence']['r_pu'],self.result['positive_sequence']['r_pu']/2)

    def test_invalid_transformer(self):
        self.cfg['transformer']['loss_kw'] = 100000
        with self.assertRaises(ValueError): calculate_source(self.cfg)

    def test_invalid_source(self):
        self.cfg['source']['short_circuit_mva'] = 0
        with self.assertRaises(ValueError): calculate_source(self.cfg)

    def test_prefault_scaling(self):
        self.cfg['prefault_pu'] = 1.05
        result = calculate_source(self.cfg)
        for k,v in self.result['bus_faults_a'].items():
            self.assertAlmostEqual(result['bus_faults_a'][k],1.05*v)

if __name__ == '__main__':
    unittest.main()
