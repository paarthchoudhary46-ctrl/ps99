import unittest
from .publish_item_images import collect,sql
from .egg_hatch_data import build
def collection(cat,name,kind,config):
    return {"status":"ok","data":[{"collection":cat,"configName":name,"category":kind,"configData":config}]}
def market(cat,cid,name,kind):
    return {"item_key":{"config_id":cid,"category":cat,"name":name,"internal_category":kind,"modifiers":{"variant":0,"shiny":False}}}
class ItemImagesTests(unittest.TestCase):
    def test_egg_exact_identity(self):
        egg=collection("Eggs","Egg X","Exclusive Eggs",{"name":"My egg","icon":"rbxassetid://42"})
        rows=collect({"Egg":egg},market("Egg","Egg X","My egg","Exclusive Eggs"))
        self.assertEqual(rows[0]["asset"],"42")
        self.assertEqual(collect({"Egg":egg},market("Egg","Egg X","Wrong","Exclusive Eggs")),[])
        self.assertNotIn("insert into",sql(rows))
        self.assertIn("not exists",sql(rows,True))
    def test_enchant_exact_tier_and_alias(self):
        c=collection("Enchants","Enchant | Walkspeed","Enchants",{"Tiers":[{"DisplayName":"Speed I","Icon":"rbxassetid://1"},{"DisplayName":"Speed II","Icon":"rbxassetid://2"}]})
        self.assertEqual(collect({"Enchant":c},market("Enchant","Walkspeed","Walkspeed II Enchant","Enchants"))[0]["asset"],"2")
        self.assertFalse(collect({"Enchant":c},market("Enchant","Walkspeed","Walkspeed III Enchant","Enchants")))
    def test_generic_single_tier(self):
        c=collection("Enchants","Enchant | Blast","Special",{"Tiers":[{"DisplayName":"Tap Blast","Icon":"rbxassetid://3"}]})
        self.assertEqual(collect({"Enchant":c},market("Enchant","Blast","Blast Enchant","Enchant"))[0]["asset"],"3")
        c["data"][0]["configData"]["Tiers"].append({"DisplayName":"Tap Blast II","Icon":"rbxassetid://4"})
        self.assertFalse(collect({"Enchant":c},market("Enchant","Blast","Blast Enchant","Enchant")))
    def test_duplicate_config_and_bad_asset(self):
        c=collection("Eggs","Egg X","Exclusive Eggs",{"name":"Egg","icon":"rbxassetid://42"})
        c["data"].append(c["data"][0])
        self.assertFalse(collect({"Egg":c},market("Egg","Egg X","Egg","Exclusive Eggs")))
    def test_odds_sum_and_duplicate(self):
        e=collection("Eggs","Egg X","Exclusive Eggs",{"name":"Egg","icon":"rbxassetid://42","pets":[["A",99],["B",1]]})
        m=market("Egg","Egg X","Egg","Exclusive Eggs")
        self.assertEqual(build(e,m)[0]["rewards"][1]["percent"],"1")
        e["data"][0]["configData"]["pets"]=[["A",99],["B",2]]
        self.assertFalse(build(e,m))
if __name__=="__main__":unittest.main()
