import unittest
from .publish_pet_images import candidates, sql

def pet(name="Huge Cat",kind="Huge",normal="rbxassetid://123",gold="rbxassetid://456",display=None):
    return {"configName":name,"category":kind,"collection":"Pets","configData":{"name":display if display is not None else name,"thumbnail":normal,"goldenThumbnail":gold}}

class ArtworkSQLTests(unittest.TestCase):
    def test_exact_two_variants(self):
        rows=candidates({"status":"ok","data":[pet()]})
        self.assertEqual([(r["base_key"],r["variant"],r["asset"]) for r in rows],[("Huge_Cat","normal","123"),("Huge_Cat","golden","456")])
    def test_refuse_ambiguous(self):
        self.assertFalse(candidates({"status":"ok","data":[pet(),pet()]}))
        self.assertFalse(candidates({"status":"ok","data":[pet("Huge Cat"),pet("Huge_Cat")]}))
    def test_strict_display_category_and_asset(self):
        self.assertFalse(candidates({"status":"ok","data":[pet(display="Other"),pet(kind="Unknown")]}))
        self.assertEqual(len(candidates({"status":"ok","data":[pet(gold="https://invalid")]})),1)
    def test_only_publish_with_flag(self):
        rows=candidates({"status":"ok","data":[pet("Huge O'Cat")]})
        query=sql(rows)
        self.assertNotIn("insert into",query)
        self.assertIn("O''Cat",query)
        self.assertIn("provider_modifiers",query)
        self.assertIn("i.display_name = c.name",query)
        self.assertIn("on conflict",sql(rows,True))
        self.assertIn("s.permission_status='approved'",sql(rows,True))
        self.assertIn("not exists",sql(rows,True))
    def test_invalid_payload(self):
        with self.assertRaises(ValueError): candidates({"status":"error","data":[]})
        with self.assertRaises(ValueError): sql([])
if __name__=="__main__":
    unittest.main()
