import unittest
from cohort import audit, compare, fit


def row(key, y="50", x="0", l="1", f="1"):
    return [key, y, x, l, f]


class Checks(unittest.TestCase):
    def test_duplicates(self):
        self.assertEqual(audit([row("A"),row("A")])[1]["counts"]["duplicate"],2)

    def test_first_failure(self):
        self.assertEqual(audit([row("A","","","0","0")])[1]["issues"],[[2,"missing"]])

    def test_toggle(self):
        data=[row("A",f="0")]
        self.assertEqual(audit(data)[1]["issues"],[[2,"complete"]])
        self.assertFalse(audit(data,strict=False)[1]["issues"])

    def test_invalid_flag(self):
        with self.assertRaises(ValueError):
            audit([row("x",l="Y")])

    def test_link(self):
        self.assertEqual(len(audit([row("A",l="0")],link=False)[0]),1)

    def test_compare(self):
        self.assertEqual(compare([row("A"),row("B")],[row("B","51"),row("C")]),
                         dict(shared=1,changed=["B"],entered=["C"],left=["A"]))

    def test_model(self):
        m=fit([row("a","10"),row("b","20"),row("c","20","1"),row("d","40","1")],1)
        self.assertEqual(m["beta"],15)
        self.assertAlmostEqual(m["se"]**2,125)
        self.assertAlmostEqual(m["low"],15-1.96*125**0.5)

    def test_undefined(self):
        self.assertIsNone(fit([row("a")],1)["beta"])

    def test_impute(self):
        self.assertEqual(audit([row("a",""),row("b")])[1]["imputed_count"],1)

    def test_invalid_codes(self):
        self.assertEqual(audit([row("a","101"),row("b",x="7")])[0],[])

    def test_smd(self):
        a=audit([row("A","30"),row("B","40"),row("C","10",f="0"),row("D","20",f="0")])[1]
        self.assertAlmostEqual(a["balance"][0]["smd"],20/50**0.5)

    def test_id(self):
        self.assertEqual(audit([row("")])[1]["issues"],[[2,"id"]])


if __name__=="__main__":
    unittest.main()
