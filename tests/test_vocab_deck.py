"""
Tests unitaires pour la validation du paquet Vocabulaire_Anglais.apkg.
"""

import unittest
from pathlib import Path
from anki_tool import AnkiPackage


class TestVocabDeck(unittest.TestCase):
    apkg_path = Path("Vocabulaire_Anglais.apkg")

    def test_file_exists(self):
        self.assertTrue(self.apkg_path.exists(), "Le fichier Vocabulaire_Anglais.apkg doit exister.")

    def test_cards_count_and_subdecks(self):
        with AnkiPackage(self.apkg_path) as pkg:
            self.assertGreaterEqual(len(pkg.cards), 200)
            self.assertGreaterEqual(len(pkg.notes), 200)
            
            # Vérifier la présence des sous-paquets
            deck_names = [d.name for d in pkg.decks.values()]
            self.assertTrue(any("Fiche 1" in name for name in deck_names))
            self.assertTrue(any("Fiche 2" in name for name in deck_names))
            self.assertTrue(any("Fiche 3" in name for name in deck_names))
            self.assertTrue(any("Fiche 4" in name for name in deck_names))
            self.assertTrue(any("Fiche 5" in name for name in deck_names))
            self.assertTrue(any("Fiche 6" in name for name in deck_names))
            self.assertTrue(any("Fiche 7" in name for name in deck_names))
            self.assertTrue(any("Fiche 8" in name for name in deck_names))

    def test_sample_card_content(self):
        with AnkiPackage(self.apkg_path) as pkg:
            # Chercher une carte spécifique
            found = False
            for note in pkg.notes.values():
                if "attorney" in note.raw_fields[0]:
                    found = True
                    self.assertIn("avocat", note.raw_fields[1])
                    break
            self.assertTrue(found, "La carte 'attorney' doit être présente avec sa traduction.")


if __name__ == "__main__":
    unittest.main()
