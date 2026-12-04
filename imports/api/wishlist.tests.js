import assert from "assert";
import { filterByBudget } from "./wishlist";

const items = [
  { title: "Scarf", price: 20 },
  { title: "Book", price: 25 },
  { title: "Free ticket", price: 0 },
  { title: "Surprise" },
];

describe("filterByBudget", function () {
  it("shows every present when the budget is empty", function () {
    assert.deepStrictEqual(filterByBudget(items, null), items);
    assert.deepStrictEqual(filterByBudget(items, ""), items);
    assert.deepStrictEqual(filterByBudget(items, undefined), items);
  });

  it("hides presents above the budget and keeps a missing price", function () {
    assert.deepStrictEqual(filterByBudget(items, 20), [
      { title: "Scarf", price: 20 },
      { title: "Free ticket", price: 0 },
      { title: "Surprise" },
    ]);
  });

  it("shows every present when the budget is not a usable number", function () {
    assert.deepStrictEqual(filterByBudget(items, -1), items);
    assert.deepStrictEqual(filterByBudget(items, Number.NaN), items);
  });
});
