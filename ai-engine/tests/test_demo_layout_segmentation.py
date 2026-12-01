import unittest

from app.demo.layout_segmentation import segment_two_column_pages


def word_line(text, left, top, block, line):
    words, x = [], left
    for word in text.split():
        words.append([word, x, top, 10 * len(word), 20, 90.0, block, 1, line])
        x += 10 * len(word) + 8
    return words


def page(number, headers, body, width=1000, height=1400):
    words = word_line("LE MONITEUR Spécial", 300, 20, 1, 1)
    for i, (text, top) in enumerate(headers):
        words += word_line(text, 50, top, 2, i + 1)
    for i, (text, top) in enumerate(body):
        words += word_line(text, 320, top, 3, i + 1)
    return {"pdf_page": number, "page_width": width, "page_height": height, "words": words}


class LayoutSegmentationTests(unittest.TestCase):
    def test_attaches_right_column_text_to_the_header_at_or_above_it(self):
        pages = [page(1, [("Article 2.-", 200), ("Article 3.-", 400)],
                      [("La loi détermine les crimes.", 205), ("Suite de l'article deux.", 240), ("Nul ne peut être puni.", 402)])]
        passages = segment_two_column_pages(pages)
        self.assertEqual([p.article_number for p in passages], ["2", "3"])
        self.assertEqual(passages[0].text_normalized, "La loi détermine les crimes.\nSuite de l'article deux.")
        self.assertEqual(passages[1].article_number_status, "layout_inferred")
        self.assertNotIn("MONITEUR", passages[0].text_normalized)

    def test_text_at_the_top_of_a_page_continues_the_previous_article(self):
        pages = [page(1, [("Article 5.-", 200)], [("Début.", 205)]),
                 page(2, [("Article 6.-", 600)], [("Fin de l'article cinq.", 150), ("Article six.", 605)])]
        passages = segment_two_column_pages(pages)
        self.assertEqual(passages[0].text_normalized, "Début.\nFin de l'article cinq.")
        self.assertEqual((passages[0].page_start, passages[0].page_end), (1, 2))

    def test_out_of_sequence_numbers_are_not_cited(self):
        pages = [page(1, [("Article 780.-", 200), ("Article 7852.-", 400), ("Article 782.-", 600)],
                      [("a.", 205), ("b.", 405), ("c.", 605)])]
        passages = segment_two_column_pages(pages)
        self.assertEqual([p.article_number for p in passages], ["780", None, "782"])
        self.assertTrue(passages[1].article_label.startswith("Article non identifié"))

    def test_duplicate_numbers_keep_only_the_first_attribution(self):
        pages = [page(1, [("Article 10.-", 200), ("Article 10.-", 400)], [("a.", 205), ("b.", 405)])]
        self.assertEqual([p.article_number for p in segment_two_column_pages(pages)], ["10", None])


if __name__ == "__main__":
    unittest.main()
