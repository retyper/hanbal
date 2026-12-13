"""Regression for tall plumes and a dropped weapon at a fall cel's side edges."""
import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw

spec = importlib.util.spec_from_file_location('baker', Path(__file__).with_name('bake-scene.py'))
baker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(baker)


class FallTest(unittest.TestCase):
    def test_all_ink_fits_above_the_baseline_and_inside_both_edges(self):
        source = Image.new('RGB', (1920, 1280), (255, 0, 255))
        ink = ImageDraw.Draw(source)
        # Tall fighter, two normal poses, then a prone body and a detached weapon.
        for rect in [(460, 30, 589, 569), (930, 200, 1109, 469), (1430, 200, 1609, 469),
                     (500, 815, 969, 969), (1040, 900, 1279, 923)]:
            ink.rectangle(rect, fill=(113, 80, 41))
        with tempfile.TemporaryDirectory() as temporary, patch.object(baker, 'PXD', temporary):
            root = Path(temporary)
            source.save(root / 'scene.png')
            baker.fall(root / 'scene.png', 'actor', root / 'scene.png')
            for cel in range(1, 5):
                with self.subTest(cel=cel), Image.open(root / f'actor-down-{cel}.png') as tile:
                    x0, y0, x1, y1 = tile.getchannel('A').getbbox()
                    self.assertGreaterEqual(min(x0, y0, tile.width - x1), 2)
                    self.assertEqual(y1, baker.FOOT)
                    if cel in (2, 3):
                        self.assertEqual((x1 - x0, y1 - y0), (60, 90))
                    if cel == 4:
                        self.assertIsNotNone(tile.getchannel('A').crop((180, 0, 208, 160)).getbbox())


if __name__ == '__main__':
    unittest.main()
