import unittest

from figures import clear_of, frame

PICTURE = (60, 30, 90, 60)


def page(*lines, pictures=(PICTURE,), marks=()):
    """lines: (top, right edge, text), starting at the left margin."""
    return {1: {'pictures': list(pictures), 'marks': list(marks),
                'lines': [((10, top, right, top + 2), text) for top, right, text in lines]}}


class FigureTests(unittest.TestCase):
    def test_a_neighbours_picture_is_cut_out_without_losing_words(self):
        # It starts well above these words, so it belongs to whatever came before.
        pages = page((51, 50, '(j) Calculate the force.'))
        out = frame(pages, [[1, 0, 50, 100, 56]], 'Calculate the force.')
        self.assertEqual(len(out), 1)
        self.assertGreaterEqual(out[0][3], 50)
        self.assertLessEqual(out[0][3], 60)

    def test_a_parts_own_picture_is_shown_whole_and_once(self):
        pages = page((31, 50, '(a) Name the organ.'), (50, 50, '(b) Name another.'))
        out = frame(pages, [[1, 0, 30, 100, 40]], 'Name the organ.')
        self.assertEqual(out, [[1, 0, 30, 59.6, 40], [1, *PICTURE]])

    def test_a_strip_stretches_over_its_picture_when_nothing_else_is_there(self):
        pages = page((31, 50, '(a) Name the organ.'))
        self.assertEqual(frame(pages, [[1, 0, 30, 100, 40]], 'Name the organ.'), [[1, 0, 30, 100, 60]])

    def test_words_that_run_past_the_picture_are_never_narrowed(self):
        pages = page((31, 95, 'A line across the whole page.'), (50, 50, 'Another part.'))
        out = frame(pages, [[1, 0, 30, 100, 40]], 'A line.')
        self.assertIn([1, 0, 30, 100, 40], out)

    def test_a_picture_already_placed_on_its_own_is_left_alone(self):
        pages = page((31, 50, '(a) Name the organ.'))
        regions = [[1, 0, 30, 59, 40], [1, 60, 30, 90, 60]]
        self.assertEqual(frame(pages, regions, 'Name the organ.'), regions)

    def test_a_lead_in_that_points_to_a_picture_below_brings_it_along(self):
        pages = page((26, 50, 'The atom is shown in the diagram.'), (70, 50, '(b) Name it.'))
        out = frame(pages, [[1, 0, 25, 100, 29], [1, 0, 70, 100, 74]], 'Name it.')
        self.assertEqual(out[1], [1, *PICTURE])

    def test_a_picture_frame_is_pulled_back_off_neighbouring_words(self):
        self.assertEqual(clear_of(PICTURE, [(10, 40, 65, 42)])[0], 65.5)


if __name__ == '__main__':
    unittest.main()
