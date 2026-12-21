import datetime,json,pathlib,tempfile,unittest
from .ps99rap_snapshot import bundle
class TestPS99RAPSnapshot(unittest.TestCase):
    def test_minimum_and_private_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=pathlib.Path(tmp)/'private'
            report=bundle(b'{"Fixture":{"name":"Fixture","category":"Pet","modifiers":{"variant":0,"shiny":false},"rap":99999999999999999999,"exists":0,"description":"omit me","thumbnail":"omit me"}}',
                datetime.datetime.now(datetime.timezone.utc).isoformat(),out)
            self.assertEqual(report["records"],1)
            sql=(out/'part-01.sql').read_text()
            self.assertIn('99999999999999999999',sql)
            self.assertIn('"exists":0',sql)
            self.assertNotIn('omit me',sql)
            self.assertEqual(sql.count('$ps99snapshot$'),2)
            self.assertTrue((out/'finish.sql').exists())
    def test_duplicate_or_fractional_values_rejected(self):
        for raw in [b'{"x":{},"x":{}}',b'{"x":{"rap":1.5}}',b'{"x":{"rap":9007199254740993.0}}',b'{"x":{"exists":true}}']:
            with tempfile.TemporaryDirectory() as tmp:
                with self.assertRaises(ValueError):
                    bundle(raw,datetime.datetime.now(datetime.timezone.utc).isoformat(),pathlib.Path(tmp)/'private')
if __name__=='__main__':unittest.main()
