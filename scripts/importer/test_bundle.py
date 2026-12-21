import json
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from .bundle import load_bundle, report, stage_bundle, validate_target, BundleError, main
from .writer import Writer
from .test_writer import FakeDB, FakeConnection

T="2020-01-01T00:00:00Z"
def fixture():
    return {"version":1,"source_key":"biggames","collections":{"Pets":{"fetched_at":T,"data":[
        {"configName":"Synthetic Cat","category":"Huge","collection":"Pets","configData":{"name":"Synthetic Cat"}}]}},
        "rap":{"fetched_at":T,"data":[{"category":"Pet","configData":{"id":"Synthetic Cat"},"value":99999999999999999999}]},
        "exists":{"fetched_at":T,"data":[{"category":"Pet","configData":{"id":"Synthetic Cat"},"value":0}]}}

class TestBundle(unittest.TestCase):
    def save(self,data):
        self.temp=TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        path=Path(self.temp.name)/"fixture.json"
        path.write_text(json.dumps(data))
        return path
    def test_valid_and_stage(self):
        p=self.save(fixture()); b=load_bundle(p); self.assertTrue(report(b)["ready"])
        db=FakeDB(); out=stage_bundle(Writer(FakeConnection(db)),b,history=True)
        self.assertEqual([r["status"] for r in out],["succeeded"]*3)
        self.assertEqual(len(db.s["latest"]),2)
        self.assertEqual({r["value"] for r in db.s["latest"].values()},{99999999999999999999,0})
        self.assertFalse(any(r["is_published"] for r in db.s["latest"].values()))
    def test_denied_preflight_no_writes(self):
        db=FakeDB(capabilities=("metadata",))
        with self.assertRaises(Exception):stage_bundle(Writer(FakeConnection(db)),load_bundle(self.save(fixture())))
        self.assertEqual(db.s["runs"],[])
    def test_invalid_observation_and_duplicates(self):
        d=fixture();d["rap"]["data"][0]["value"]=1.5
        b=load_bundle(self.save(d));self.assertFalse(report(b)["ready"])
        d=fixture();d["rap"]["data"].append(d["rap"]["data"][0]);self.assertFalse(report(load_bundle(self.save(d)))["ready"])
        d=fixture();d["rap"]["provider_observed_at"]="2021-01-01T00:00:00Z"
        with self.assertRaises(BundleError):load_bundle(self.save(d))
    def test_empty_and_wrong_source(self):
        d=fixture();d["exists"]["data"]=[];self.assertFalse(report(load_bundle(self.save(d)))["ready"])
        d=fixture();d["source_key"]="wrong"
        with self.assertRaises(BundleError):load_bundle(self.save(d))
    def test_duplicate_json(self):
        p=self.save(fixture());p.write_text('{"version":1,"version":1}')
        with self.assertRaises(BundleError):load_bundle(p)
    def test_offline_does_not_connect(self):
        with patch("socket.socket.connect",side_effect=AssertionError("network not allowed")), patch("builtins.print"):
            self.assertEqual(main([str(self.save(fixture()))]),0)
    def test_target_requires_correct_project(self):
        ref="a"*20
        validate_target(f"postgresql://importer:fake@db.{ref}.supabase.co:5432/postgres",ref)
        validate_target(f"postgresql://importer.{ref}:fake@aws-1-ap-south-1.pooler.supabase.com:5432/postgres",ref)
        for target in ["postgresql://a:b@localhost/postgres",f"postgresql://a:b@db.{ref}.supabase.co:6543/postgres",f"postgresql://a:b@db.{ref}.supabase.co/postgres?sslmode=disable"]:
            with self.assertRaises(BundleError):validate_target(target,ref)

if __name__=="__main__": unittest.main()
