"""Pricing engine checks from the V16 rules. No server or database needed:

    cd backend && python -m pytest test_pricing.py
"""
import os

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "pricing_test")
os.environ.setdefault("JWT_SECRET", "pricing-test-only")

import pytest
from pydantic import ValidationError

from server import (
    DomesticPriceRequest, InternationalPriceRequest, compute_domestic_price, compute_international_price,
)


def hotel(gst_method, **rate):
    return compute_domestic_price(DomesticPriceRequest(
        kind="domestic", travellers={"adults": 2}, rooms=1, gst_method=gst_method,
        hotels=[{"label": "Hotel", "nights": 1, "double_room": rate}],
    ))


@pytest.mark.parametrize("method, total", [
    ("gst_5", 11445),               # (10,000 + 500 + 600 - 200) x 1.05
    ("gst_18", 12154),              # (10,000 + 500 - 200) x 1.18
    ("gst_18_on_charges", 10990),   # 10,900 + 18% of 500, discount leaves the tax alone
])
def test_hotel_gst_methods(method, total):
    # In "gst_18" the supplier tax is always 18%, so the 6% here is ignored.
    r = hotel(method, rate=10000, supplier_tax=6, charges=500, discount=200)
    assert r["client"]["total"] == total


def test_gst_18_pays_only_the_difference():
    r = hotel("gst_18", rate=10000, charges=500)
    assert r["client"]["total"] == 12390
    assert r["internal"]["purchase_gst"] == 1800
    assert r["internal"]["sale_gst"] == 1890
    assert r["internal"]["gst_payable"] == 90
    assert r["internal"]["margin"] == 500


def kerala(**changes):
    included = {"basis": "included"}
    return DomesticPriceRequest(**{
        "kind": "domestic", "travellers": {"adults": 2}, "rooms": 1, "gst_method": "gst_18_on_charges",
        "flights": [{"label": "IndiGo", "adult": 12376}, {"label": "Air India", "adult": 11538}],
        "vehicles": [{"label": "Innova Crysta", "cost": 17500, "markup": 2500}],
        "hotels": [
            {"label": "Airlink Castle", "nights": 1,
             "double_room": {"basis": "package", "rate": 177500, "charges": 21300}},
            {"label": "Marrari Beach", "nights": 4, "double_room": included},
            {"label": "Brunton Boatyard", "nights": 1, "double_room": included},
        ],
        **changes,
    })


def test_kerala_sample():
    r = compute_domestic_price(kerala())
    assert r["client"]["total"] == 272380.75
    assert r["client"]["flights"] == 47828


def test_transport_is_shared_once_whichever_way_it_is_split():
    travellers = {"adults": 2, "children_with_bed": 1}
    rooms = [{"label": "H", "nights": 1, "double_room": {"rate": 5000}, "child_with_bed": {"rate": 1000}}]
    a, b = (
        compute_domestic_price(kerala(travellers=travellers, hotels=rooms, transport_split=s))["client"]
        for s in ("adults", "adults_and_children")
    )
    assert a["total"] == b["total"]
    assert a["lines"] != b["lines"]


def bali(**changes):
    return InternationalPriceRequest(**{
        "kind": "international", "travellers": {"adults": 2, "children_with_bed": 1},
        "currency": "USD", "roe": 100,
        "flights": [{"adult": 42000, "child": 33000}],
        "documents": [{"label": "Indonesia", "adult": 3200}, {"label": "Single trip", "adult": 950, "child": 700}],
        "stays": [{"adult": 200, "child": 90}, {"adult": 150, "child": 70}],
        "services": [{"adult": 45, "child": 20}, {"adult": 55, "child": 30}],
        "charges": {"adult": 70, "child": 40},
        **changes,
    })


def test_bali_sample():
    c = compute_international_price(bali())["client"]
    assert c["total"] == 267359
    assert [(x["label"], x["unit_price"], x["qty"]) for x in c["lines"]] == [("Adult", 101842, 2), ("Child", 63675, 1)]


def test_blank_child_price_copies_the_adult_and_zero_is_free():
    blank, free = (
        compute_international_price(bali(services=[{"adult": 100, "child": child}]))["client"]["lines"][1]["unit_price"]
        for child in (None, 0)
    )
    assert blank - free == 10710   # 100 x 100 x 1.05 x 1.02


@pytest.mark.parametrize("request_, problem", [
    (bali(roe=None), "Enter your exchange rate."),
    (bali(dmc={"amount": 900}), "Use either one DMC price or itemised hotels and services, not both."),
    (bali(stays=[], services=[]), "Add a priced hotel, activity or transfer."),
])
def test_unfinished_international_trip_has_no_price(request_, problem):
    r = compute_international_price(request_)
    assert {k: r[k] for k in r if k != "workings"} == {
        "ready": False, "problems": [problem], "client": None, "internal": None,
    }


@pytest.mark.parametrize("rate, problem", [
    ({"rate": 0}, "Enter a double room rate for Hotel."),
    ({"rate": 100, "discount": 500}, "The discount is more than the double room price."),
    ({"basis": "included"}, "Add a package price for double room."),
])
def test_unfinished_hotel_has_no_price(rate, problem):
    r = hotel("gst_5", **rate)
    assert not r["ready"] and r["client"] is None and problem in r["problems"]


def test_client_part_never_carries_costs_or_margin():
    for r in (compute_domestic_price(kerala()), compute_international_price(bali())):
        assert set(r["client"]) == {"currency", "lines", "per_person", "flights", "documents", "extras", "land", "tcs", "total"}
        assert all(set(x) == {"label", "unit_price", "qty", "amount"} for x in r["client"]["lines"])
        assert all(
            set(x) == {"who", "qty", "flights", "documents", "land", "tcs", "total"} for x in r["client"]["per_person"]
        )


def test_workings_show_each_row():
    w = compute_domestic_price(kerala())["workings"]
    assert w["vehicles"] == [
        {"purchase_gst": 875, "purchase": 18375, "marked_up": 20875, "sale_gst": 1043.75, "total": 21918.75},
    ]
    assert w["hotels"][0]["double_room"]["sale"] == 202634
    assert w["hotels"][1] == {}
    w = compute_international_price(bali())["workings"]
    assert (w["land_purchase"], w["land_purchase_inr"], w["charges"], w["gst"], w["tcs"]) == (1110, 111000, 18000, 6450, 2709)


@pytest.mark.parametrize("bad", [{"airfare_fee": -1}, {"airfare_fees": 5}, {"travellers": {"adults": 0}}])
def test_bad_input_is_refused(bad):
    with pytest.raises(ValidationError):
        bali(**bad)
