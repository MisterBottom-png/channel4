"""Synthetic parser and threshold tests only. No phone measurements."""
import contextlib
import csv
import io
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
import latency


def read(*rows):
    data = io.StringIO()
    writer = csv.writer(data)
    writer.writerow(latency.COLUMNS)
    writer.writerows(rows)
    data.seek(0)
    return latency.read_rows(data)


class LatencyTest(unittest.TestCase):
    def test_blank_form_cannot_be_scored_or_overwrite_results(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "latency.csv"
            latency.make_template(path)
            with self.assertRaises(FileExistsError):
                latency.make_template(path)
            with path.open() as stream:
                self.assertEqual(len(list(csv.DictReader(stream))), 120)
                stream.seek(0)
                with self.assertRaises(ValueError):
                    latency.read_rows(stream)

    def test_reject_bad_observations(self):
        row = ["ru-RU", "buds", "1", "warm", "normal", "spoken", "100", "800"]
        for field, value in [(0, "ru"), (1, "other"), (2, "0"), (3, "?"), (4, "?"),
                             (5, "failed"), (6, "-1"), (7, "nan"), (7, "inf"), (7, "99")]:
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                read(row[:field] + [value] + row[field + 1:])
        with self.assertRaises(ValueError):
            read(row, row)

    def test_metrics_and_separate_populations(self):
        self.assertEqual(latency.metrics([1000] * 15 + [3000] * 13 + [5000, 9000]), (2000, 5000))
        data = read(*[
            [locale, route, n, "warm", "normal", "spoken", "1", "4001"]
            for locale, route in latency.GROUPS for n in range(1, 31)
        ], ["en-US", "speaker", 31, "cold", "normal", "spoken", 5, 55000],
            ["en-US", "speaker", 32, "warm", "reduced", "spoken", 1, 9000],
            ["en-US", "speaker", 33, "warm", "normal", "failed", 1, ""])
        with contextlib.redirect_stdout(io.StringIO()) as output:
            self.assertTrue(latency.report(data))
            self.assertIn("spoken 30  failed 1", output.getvalue())
            group = data["en-US", "speaker"]
            group[0:2] = [("warm", "normal", 8000)] * 2
            self.assertTrue(latency.report(data))
            group[0:2] = [("warm", "normal", 8001)] * 2
            self.assertFalse(latency.report(data))
            group.pop(0)
            self.assertFalse(latency.report(data))
            self.assertIn("INCOMPLETE", output.getvalue())
