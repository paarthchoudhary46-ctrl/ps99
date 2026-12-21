import unittest
from scripts.importer.image_candidates import extract_candidates

def official(rows):
    return {"status":"ok","data":rows}
def row(name="Test Pet", cat="Huge", normal="rbxassetid://123", golden="rbxassetid://456"):
    return {"collection":"Pets","configName":name,"category":cat,"configData":{"thumbnail":normal,"goldenThumbnail":golden}}
def pet(code=0,shiny=False,config="Test Pet",cat="Huge"):
    return {"category":"Pet","config_id":config,"internal_category":cat,"modifiers":{"variant":code,"shiny":shiny}}
class ImageCandidatesTest(unittest.TestCase):
    def test_exact_normal_and_golden_only(self):
        result, counts=extract_candidates(official([row()]),{"Normal":pet(),"Golden":pet(1),"Rainbow":pet(2),"Shiny":pet(0,True)})
        self.assertEqual([i["asset_id"] for i in result],["123","456"])
        self.assertEqual(counts,{"no_verified_variant_art":2,"candidates":2})
    def test_no_name_or_category_fallback(self):
        result, counts=extract_candidates(official([row()]),{"Near":pet(config="test pet"),"Wrong":pet(cat="Titanic"),"Blank":pet(config=None)})
        self.assertEqual(result,[])
        self.assertEqual(counts["unmatched"],3)
    def test_conflicts_and_invalid_assets(self):
        self.assertEqual(extract_candidates(official([row(),row()]),{"X":pet()})[0],[])
        self.assertEqual(extract_candidates(official([row(normal="https://example.com/image",golden="")]),{"X":pet(),"G":pet(1)})[0],[])
    def test_invalid_response(self):
        with self.assertRaises(ValueError):
            extract_candidates({"status":"error"},{})
