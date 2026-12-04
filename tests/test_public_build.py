import importlib.util, tempfile, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('validate',Path(__file__).resolve().parents[1]/'scripts/validate.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class PublicArtifactTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        (self.root/'interactive/example').mkdir(parents=True)
        (self.root/'interactive/example/index.html').write_text('<title>Example</title>')
        self.config={'items':[{'id':'example','route':'interactive/example/'}]}
    def test_valid_nested_route(self):
        (self.root/'index.html').write_text('<a href="interactive/example/">Open</a>')
        self.assertTrue(m.validate(self.root,self.config))
    def test_broken_relative_asset_rejected(self):
        (self.root/'interactive/example/index.html').write_text('<img src="../../images/missing.png">')
        with self.assertRaisesRegex(ValueError,'missing'):m.validate(self.root,self.config)
    def test_missing_item_rejected(self):
        (self.root/'interactive/example/index.html').unlink()
        with self.assertRaisesRegex(ValueError,'Missing item'):m.validate(self.root,self.config)
    def test_private_material_rejected(self):
        (self.root/'authoring').mkdir();(self.root/'authoring/notes.html').write_text('notes')
        with self.assertRaisesRegex(ValueError,'Source-only'):m.validate(self.root,self.config)
    def test_legacy_host_rejected(self):
        (self.root/'index.html').write_text('<iframe src="https://jjohnson-47.github.io/stat253-course-assets/example/"></iframe>')
        with self.assertRaisesRegex(ValueError,'Legacy hosting'):m.validate(self.root,self.config)

    def test_root_relative_asset_rejected(self):
        (self.root/'image.png').write_bytes(b'example')
        (self.root/'index.html').write_text('<img src="/image.png">')
        with self.assertRaisesRegex(ValueError,'root-relative'):m.validate(self.root,self.config)
