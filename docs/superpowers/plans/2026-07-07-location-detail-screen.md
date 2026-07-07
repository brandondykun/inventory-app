# Location Detail Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a recursive, single-level "location detail" screen that shows a unit's direct items and links to its sub-units, backed by a new aggregated read endpoint, plus a create-subdivision flow.

**Architecture:** A new Django REST endpoint `GET /units/<id>/overview/` returns one unit's basics, subtree rollup counts, direct child summaries, and direct items (union of stock + par, nested by `Item.parent`). The Expo screen renders that payload with a FlashList over a flattened row model; a shared `UnitForm` powers both create-location and a new create-subdivision screen.

**Tech Stack:** Backend — Django, DRF, drf-spectacular, pytest + factory_boy. Frontend — Expo Router, React Native, NativeWind, TanStack React Query, React Hook Form + Zod, @shopify/flash-list, lucide-react-native.

## Global Constraints

- **Two repos.** Backend lives in `/Users/brandon/repos/inventory-app/api` (git root, branch `main`); frontend in `/Users/brandon/repos/inventory-app/app` (git root, branch `dev`). Backend tasks commit in the api repo; frontend tasks in the app repo.
- **Backend branch.** Before Task 1, in the api repo create a working branch: `git -C /Users/brandon/repos/inventory-app/api checkout -b feat/unit-overview-endpoint`.
- **Run backend tests from `api/`:** `cd /Users/brandon/repos/inventory-app/api && python -m pytest <path> -v`. Config auto-loads `config.settings.test`, `--reuse-db`.
- **Run frontend checks from `app/`:** `npx tsc --noEmit` (typecheck) and `npm run lint`. There is **no** frontend unit-test harness — do not add one; verify UI in the browser with `npm run web`.
- **Commit style:** Conventional Commits prefixes (`feat`, `fix`, `chore`, `refactor`, `docs`, `test`). Do **not** add a `Co-Authored-By: Claude` trailer (repo rule).
- **"Below par" = alerts.** The canonical below-par signal is an active `LOW_QUANTITY` `Alert` keyed by `(unit, item)` (see `apps/inventory/alerts.py`). Never recompute a threshold; read alerts.
- **Decimals are strings.** DRF serializes `DecimalField` as strings (e.g. `"2.00"`); the endpoint returns `on_hand`/`par`/`min` as strings and the frontend types them as `string`.
- **UI skills.** Before writing any component, invoke the `theming` and `web-styling` skills. Confirm semantic Tailwind class names and `ColorPalette` keys against `src/theme/theme-tokens.ts` / `src/hooks/useThemeColors.ts` — do not invent classes or color keys. Class names in this plan are the intent; reconcile them with the theme skill.

---

## Task 1: Overview endpoint scaffold — unit basics, schema, org scoping

**Files:**
- Modify: `apps/inventory/services.py` (add `build_unit_overview`)
- Modify: `apps/inventory/views.py` (add `UnitOverviewView`, import service + schema)
- Modify: `apps/inventory/urls.py` (add `overview/` route + import)
- Modify: `apps/inventory/schema.py` (add `UNIT_OVERVIEW_SCHEMA` + response serializer)
- Test: `apps/inventory/tests/test_unit_overview_api.py` (create)
- Test: `apps/inventory/tests/test_inventory_schema.py` (add one test)

**Interfaces:**
- Produces: `build_unit_overview(unit) -> dict` returning keys `id, name, description, unit_type (None | {id,name}), parent (None | str), subtree_item_count, subtree_below_par_count, children (list), items (list)`.
- Produces: `GET /api/organizations/<org_id>/units/<unit_id>/overview/` (name `inventory:unit-overview`).

- [ ] **Step 1: Write the failing tests**

Create `apps/inventory/tests/test_unit_overview_api.py`:

```python
import pytest
from rest_framework.test import APIClient

from apps.inventory.tests.factories import (
    InventoryUnitFactory,
    UnitTypeFactory,
)
from apps.organizations.models import Membership
from apps.organizations.tests.factories import OrganizationFactory
from apps.users.tests.factories import UserFactory


def _client(org):
    user = UserFactory()
    Membership.objects.create(organization=org, user=user)
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def _url(org, unit):
    return f"/api/organizations/{org.id}/units/{unit.id}/overview/"


@pytest.mark.django_db
def test_overview_returns_unit_basics_and_expands_unit_type():
    org = OrganizationFactory()
    ut = UnitTypeFactory(organization=org, name="ALS Ambulance")
    unit = InventoryUnitFactory(organization=org, name="Medic 1", unit_type=ut)
    resp = _client(org).get(_url(org, unit))
    assert resp.status_code == 200
    assert resp.data["id"] == str(unit.id)
    assert resp.data["name"] == "Medic 1"
    assert resp.data["unit_type"] == {"id": str(ut.id), "name": "ALS Ambulance"}
    assert resp.data["parent"] is None
    assert resp.data["children"] == []
    assert resp.data["items"] == []
    assert resp.data["subtree_item_count"] == 0
    assert resp.data["subtree_below_par_count"] == 0


@pytest.mark.django_db
def test_overview_null_unit_type_serializes_none():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org, unit_type=None)
    resp = _client(org).get(_url(org, unit))
    assert resp.status_code == 200
    assert resp.data["unit_type"] is None


@pytest.mark.django_db
def test_overview_foreign_org_unit_404s():
    org = OrganizationFactory()
    other = OrganizationFactory()
    unit = InventoryUnitFactory(organization=other)
    resp = _client(org).get(_url(org, unit))
    assert resp.status_code == 404


@pytest.mark.django_db
def test_overview_requires_membership():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    stranger = UserFactory()
    client = APIClient()
    client.force_authenticate(user=stranger)
    resp = client.get(_url(org, unit))
    assert resp.status_code in (403, 404)
```

Add to `apps/inventory/tests/test_inventory_schema.py`:

```python
def test_unit_overview_documented():
    schema = build_schema()
    get = operation(schema, "overview/", "get")
    assert get["summary"] == "Unit overview"
    assert get["tags"] == ["Inventory: Units"]
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py apps/inventory/tests/test_inventory_schema.py::test_unit_overview_documented -v`
Expected: FAIL (404 — route not registered; schema path not found).

- [ ] **Step 3: Add the service function (basics only)**

In `apps/inventory/services.py`, add near the other helpers:

```python
def _unit_type_dict(unit):
    ut = unit.unit_type
    return {"id": str(ut.id), "name": ut.name} if ut is not None else None


def build_unit_overview(unit):
    """Aggregate one unit's overview for the location-detail screen: basics,
    subtree rollup counts, direct child summaries, and this unit's direct items
    (union of stock + par), nested by Item.parent. Filled in across tasks."""
    return {
        "id": str(unit.id),
        "name": unit.name,
        "description": unit.description,
        "unit_type": _unit_type_dict(unit),
        "parent": str(unit.parent_id) if unit.parent_id else None,
        "subtree_item_count": 0,
        "subtree_below_par_count": 0,
        "children": [],
        "items": [],
    }
```

- [ ] **Step 4: Add the response serializer + schema**

In `apps/inventory/schema.py`, add a response serializer (used for docs only) and the schema constant. Reuse the same units tag constant the neighboring unit schemas use (search the file for the `"Inventory: Units"` tag — e.g. `UNITS_TAG`) and `_READ_ERRORS`:

```python
class _UnitOverviewSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    description = serializers.CharField()
    unit_type = serializers.DictField(allow_null=True)
    parent = serializers.UUIDField(allow_null=True)
    subtree_item_count = serializers.IntegerField()
    subtree_below_par_count = serializers.IntegerField()
    children = serializers.ListField(child=serializers.DictField())
    items = serializers.ListField(child=serializers.DictField())


UNIT_OVERVIEW_SCHEMA = extend_schema_view(
    get=extend_schema(
        tags=[UNITS_TAG],
        summary="Unit overview",
        description="Aggregated read for the location-detail screen: the unit's "
        "basics, subtree item/below-par roll-ups, direct child-unit summaries, "
        "and this unit's direct items (union of stock and par) nested by parent "
        "item. Read-only.",
        responses={200: _UnitOverviewSerializer, **_READ_ERRORS},
    ),
)
```

- [ ] **Step 5: Add the view**

In `apps/inventory/views.py`, add to the `.services` import line `build_unit_overview`, add `UNIT_OVERVIEW_SCHEMA` to the `.schema` imports, and add the view (near `UnitAlertSummaryView`):

```python
@UNIT_OVERVIEW_SCHEMA
class UnitOverviewView(_UnitScopedMixin, generics.GenericAPIView):
    serializer_class = InventoryUnitSerializer  # unused for output; satisfies GenericAPIView

    def get(self, request, *args, **kwargs):
        unit = self.get_unit()
        return Response(build_unit_overview(unit))
```

- [ ] **Step 6: Register the route**

In `apps/inventory/urls.py`, add `UnitOverviewView` to the imports and this path (next to the alert-summary path):

```python
    path(
        "organizations/<uuid:org_id>/units/<uuid:unit_id>/overview/",
        UnitOverviewView.as_view(),
        name="unit-overview",
    ),
```

- [ ] **Step 7: Run tests to verify they pass**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py apps/inventory/tests/test_inventory_schema.py::test_unit_overview_documented -v`
Expected: PASS (all 5).

- [ ] **Step 8: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/api add apps/inventory/services.py apps/inventory/views.py apps/inventory/urls.py apps/inventory/schema.py apps/inventory/tests/test_unit_overview_api.py apps/inventory/tests/test_inventory_schema.py
git -C /Users/brandon/repos/inventory-app/api commit -m "feat: add unit overview endpoint scaffold"
```

---

## Task 2: Overview items — union of stock + par, fields, and sub-item nesting

**Files:**
- Modify: `apps/inventory/services.py` (add `_build_unit_items`, call it from `build_unit_overview`)
- Test: `apps/inventory/tests/test_unit_overview_api.py` (add tests)

**Interfaces:**
- Consumes: `build_unit_overview(unit)` from Task 1.
- Produces: each entry of `items` is a dict with keys `id, name, sku, description, tracks_expiration, on_hand (str), par (str|None), min (str|None), unit_of_measure ({id,abbreviation,name}|None), nearest_expiration (ISO date str|None), below_par (bool), children (list of same shape)`.

- [ ] **Step 1: Write the failing tests**

Add to `apps/inventory/tests/test_unit_overview_api.py` (extend imports):

```python
from datetime import date

from apps.inventory.models import Alert
from apps.inventory.tests.factories import (
    AlertFactory,
    ItemFactory,
    ParTemplateFactory,
    ParTemplateItemFactory,
    StockLotFactory,
    UnitOfMeasureFactory,
)


@pytest.mark.django_db
def test_overview_item_with_stock_and_par_shows_on_hand_over_par():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    uom = UnitOfMeasureFactory(organization=org, abbreviation="box")
    item = ItemFactory(organization=org, name="Nitrile Gloves M")
    StockLotFactory(unit=unit, item=item, unit_of_measure=uom, quantity=2)
    template = ParTemplateFactory(organization=org, unit=unit)
    ParTemplateItemFactory(
        template=template, item=item, scope_unit=unit, unit_of_measure=uom,
        par_quantity=10, min_quantity=4,
    )
    resp = _client(org).get(_url(org, unit))
    (row,) = resp.data["items"]
    assert row["name"] == "Nitrile Gloves M"
    assert row["on_hand"] == "2.00"
    assert row["par"] == "10.00"
    assert row["min"] == "4.00"
    assert row["unit_of_measure"] == {"id": str(uom.id), "abbreviation": "box", "name": uom.name}
    assert row["children"] == []


@pytest.mark.django_db
def test_overview_par_without_stock_shows_zero_on_hand():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    uom = UnitOfMeasureFactory(organization=org)
    item = ItemFactory(organization=org)
    template = ParTemplateFactory(organization=org, unit=unit)
    ParTemplateItemFactory(
        template=template, item=item, scope_unit=unit, unit_of_measure=uom, par_quantity=8
    )
    resp = _client(org).get(_url(org, unit))
    (row,) = resp.data["items"]
    assert row["on_hand"] == "0"
    assert row["par"] == "8.00"


@pytest.mark.django_db
def test_overview_stock_without_par_has_null_par():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    item = ItemFactory(organization=org)
    StockLotFactory(unit=unit, item=item, quantity=6)
    resp = _client(org).get(_url(org, unit))
    (row,) = resp.data["items"]
    assert row["par"] is None
    assert row["min"] is None
    assert row["on_hand"] == "6.00"


@pytest.mark.django_db
def test_overview_item_below_par_flag_from_active_alert():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    item = ItemFactory(organization=org)
    StockLotFactory(unit=unit, item=item, quantity=2)
    AlertFactory(
        organization=org, unit=unit, item=item,
        alert_type=Alert.AlertType.LOW_QUANTITY, status=Alert.Status.ACTIVE,
    )
    resp = _client(org).get(_url(org, unit))
    (row,) = resp.data["items"]
    assert row["below_par"] is True


@pytest.mark.django_db
def test_overview_nearest_expiration_is_soonest_lot():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    item = ItemFactory(organization=org, tracks_expiration=True)
    StockLotFactory(unit=unit, item=item, quantity=1, expiration_date=date(2026, 11, 1))
    StockLotFactory(unit=unit, item=item, quantity=1, expiration_date=date(2026, 7, 1),
                    lot_number="B")
    resp = _client(org).get(_url(org, unit))
    (row,) = resp.data["items"]
    assert row["on_hand"] == "2.00"
    assert row["nearest_expiration"] == "2026-07-01"


@pytest.mark.django_db
def test_overview_nests_sub_items_under_parent():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    kit = ItemFactory(organization=org, name="Airway Kit")
    child_a = ItemFactory(organization=org, name="ET Tubes", parent=kit)
    child_b = ItemFactory(organization=org, name="OPA Set", parent=kit)
    StockLotFactory(unit=unit, item=kit, quantity=1)
    StockLotFactory(unit=unit, item=child_a, quantity=6)
    StockLotFactory(unit=unit, item=child_b, quantity=1)
    resp = _client(org).get(_url(org, unit))
    (kit_row,) = resp.data["items"]
    assert kit_row["name"] == "Airway Kit"
    child_names = [c["name"] for c in kit_row["children"]]
    assert child_names == ["ET Tubes", "OPA Set"]
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py -v -k "item or par or stock or nearest or nests"`
Expected: FAIL (items is `[]`).

- [ ] **Step 3: Implement `_build_unit_items` and wire it in**

In `apps/inventory/services.py`, ensure imports include `from collections import defaultdict`, `from decimal import Decimal`, `from django.db.models import Sum`, and the models `Alert, Item, ParTemplateItem, StockLot` (add any missing). Add:

```python
def _build_unit_items(unit, low_pairs):
    """This unit's direct item rows: the union of items with a StockLot in the
    unit and items with a ParTemplateItem scoped to the unit, nested by
    Item.parent. `low_pairs` is the set of (unit_id, item_id) with an active
    low-quantity alert."""
    on_hand_by_item = {
        r["item_id"]: r["on_hand"]
        for r in StockLot.objects.filter(unit=unit).values("item_id").annotate(
            on_hand=Sum("quantity")
        )
    }

    # Representative stock uom + soonest expiration per item.
    stock_meta = {}
    for lot in StockLot.objects.filter(unit=unit).select_related("unit_of_measure"):
        meta = stock_meta.setdefault(
            lot.item_id, {"uom": lot.unit_of_measure, "nearest_exp": None}
        )
        if lot.expiration_date is not None:
            cur = meta["nearest_exp"]
            if cur is None or lot.expiration_date < cur:
                meta["nearest_exp"] = lot.expiration_date

    par_by_item = {
        line.item_id: line
        for line in ParTemplateItem.objects.filter(scope_unit=unit).select_related(
            "unit_of_measure", "item"
        )
    }

    item_ids = set(on_hand_by_item) | set(par_by_item)
    if not item_ids:
        return []

    items = {
        i.id: i
        for i in Item.objects.filter(id__in=item_ids).select_related(
            "default_unit_of_measure"
        )
    }

    def _uom_for(item_id):
        par_line = par_by_item.get(item_id)
        if par_line is not None:
            return par_line.unit_of_measure
        meta = stock_meta.get(item_id)
        if meta is not None and meta["uom"] is not None:
            return meta["uom"]
        return items[item_id].default_unit_of_measure

    def _row(item_id):
        item = items[item_id]
        par_line = par_by_item.get(item_id)
        uom = _uom_for(item_id)
        nearest = stock_meta.get(item_id, {}).get("nearest_exp")
        return {
            "id": str(item.id),
            "name": item.name,
            "sku": item.sku,
            "description": item.description,
            "tracks_expiration": item.tracks_expiration,
            "on_hand": str(on_hand_by_item.get(item_id, Decimal("0"))),
            "par": str(par_line.par_quantity) if par_line else None,
            "min": (
                str(par_line.min_quantity)
                if par_line and par_line.min_quantity is not None
                else None
            ),
            "unit_of_measure": (
                {"id": str(uom.id), "abbreviation": uom.abbreviation, "name": uom.name}
                if uom is not None
                else None
            ),
            "nearest_expiration": nearest.isoformat() if nearest else None,
            "below_par": (unit.id, item.id) in low_pairs,
            "children": [],
        }

    rows = {iid: _row(iid) for iid in item_ids}
    roots = []
    for iid in item_ids:
        parent_id = items[iid].parent_id
        if parent_id is not None and parent_id in rows:
            rows[parent_id]["children"].append(rows[iid])
        else:
            roots.append(rows[iid])
    roots.sort(key=lambda r: r["name"].lower())
    for r in rows.values():
        r["children"].sort(key=lambda c: c["name"].lower())
    return roots
```

Then in `build_unit_overview`, compute `low_pairs` and replace `"items": []`:

```python
    low_pairs = set(
        Alert.objects.filter(
            organization_id=unit.organization_id,
            unit_id__in=unit.subtree_ids(),
            status=Alert.Status.ACTIVE,
            alert_type=Alert.AlertType.LOW_QUANTITY,
        ).values_list("unit_id", "item_id")
    )
```

and `"items": _build_unit_items(unit, low_pairs),`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py -v`
Expected: PASS (all, including Task 1's).

- [ ] **Step 5: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/api add apps/inventory/services.py apps/inventory/tests/test_unit_overview_api.py
git -C /Users/brandon/repos/inventory-app/api commit -m "feat: return direct items with on-hand/par and nested sub-items in unit overview"
```

---

## Task 3: Child summaries and header subtree roll-ups

**Files:**
- Modify: `apps/inventory/services.py` (fill in `children`, `subtree_item_count`, `subtree_below_par_count`)
- Test: `apps/inventory/tests/test_unit_overview_api.py` (add tests)

**Interfaces:**
- Consumes: `build_unit_overview(unit)` from Tasks 1–2.
- Produces: each `children` entry has `id, name, unit_type ({id,name}|None), direct_item_count (int), direct_subunit_count (int), below_par_count (int)`; top-level `subtree_item_count` and `subtree_below_par_count` are ints over the unit's subtree.

- [ ] **Step 1: Write the failing tests**

Add to `apps/inventory/tests/test_unit_overview_api.py`:

```python
@pytest.mark.django_db
def test_overview_child_summary_counts_direct_items_and_subunits():
    org = OrganizationFactory()
    root = InventoryUnitFactory(organization=org)
    cab = InventoryUnitFactory(organization=org, parent=root, name="Airway Cabinet")
    InventoryUnitFactory(organization=org, parent=cab)  # grandchild -> cab has 1 subunit
    item = ItemFactory(organization=org)
    StockLotFactory(unit=cab, item=item, quantity=3)  # 1 direct item in cab
    resp = _client(org).get(_url(org, root))
    (child,) = resp.data["children"]
    assert child["id"] == str(cab.id)
    assert child["name"] == "Airway Cabinet"
    assert child["direct_item_count"] == 1
    assert child["direct_subunit_count"] == 1
    assert child["below_par_count"] == 0


@pytest.mark.django_db
def test_overview_child_below_par_count_spans_child_subtree():
    org = OrganizationFactory()
    root = InventoryUnitFactory(organization=org)
    cab = InventoryUnitFactory(organization=org, parent=root)
    deep = InventoryUnitFactory(organization=org, parent=cab)
    item = ItemFactory(organization=org)
    # An active low-qty alert deep inside the child's subtree.
    AlertFactory(
        organization=org, unit=deep, item=item,
        alert_type=Alert.AlertType.LOW_QUANTITY, status=Alert.Status.ACTIVE,
    )
    resp = _client(org).get(_url(org, root))
    (child,) = resp.data["children"]
    assert child["below_par_count"] == 1


@pytest.mark.django_db
def test_overview_header_rollups_span_whole_subtree():
    org = OrganizationFactory()
    root = InventoryUnitFactory(organization=org)
    cab = InventoryUnitFactory(organization=org, parent=root)
    item_root = ItemFactory(organization=org)
    item_cab = ItemFactory(organization=org)
    StockLotFactory(unit=root, item=item_root, quantity=5)   # 1 position in root
    StockLotFactory(unit=cab, item=item_cab, quantity=1)     # 1 position in cab
    AlertFactory(
        organization=org, unit=cab, item=item_cab,
        alert_type=Alert.AlertType.LOW_QUANTITY, status=Alert.Status.ACTIVE,
    )
    resp = _client(org).get(_url(org, root))
    assert resp.data["subtree_item_count"] == 2
    assert resp.data["subtree_below_par_count"] == 1


@pytest.mark.django_db
def test_overview_item_position_counted_once_when_stock_and_par_coexist():
    org = OrganizationFactory()
    unit = InventoryUnitFactory(organization=org)
    uom = UnitOfMeasureFactory(organization=org)
    item = ItemFactory(organization=org)
    StockLotFactory(unit=unit, item=item, unit_of_measure=uom, quantity=2)
    template = ParTemplateFactory(organization=org, unit=unit)
    ParTemplateItemFactory(
        template=template, item=item, scope_unit=unit, unit_of_measure=uom, par_quantity=10
    )
    resp = _client(org).get(_url(org, unit))
    assert resp.data["subtree_item_count"] == 1
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py -v -k "child or header or position"`
Expected: FAIL (children `[]`, counts `0`).

- [ ] **Step 3: Implement the roll-ups**

In `apps/inventory/services.py`, replace the **entire body** of `build_unit_overview` (everything after its docstring — the Task-2 `low_pairs`/return block) with the following, which recomputes `low_pairs` and adds positions, per-unit below-par, children, and header counts:

```python
    org_id = unit.organization_id
    subtree_ids = unit.subtree_ids()

    low_pairs = set(
        Alert.objects.filter(
            organization_id=org_id,
            unit_id__in=subtree_ids,
            status=Alert.Status.ACTIVE,
            alert_type=Alert.AlertType.LOW_QUANTITY,
        ).values_list("unit_id", "item_id")
    )
    below_par_by_unit = defaultdict(int)
    for uid, _item_id in low_pairs:
        below_par_by_unit[uid] += 1

    # (unit, item) positions across the subtree: union of stock and par.
    positions = set(
        StockLot.objects.filter(unit_id__in=subtree_ids).values_list("unit_id", "item_id")
    ) | set(
        ParTemplateItem.objects.filter(scope_unit_id__in=subtree_ids).values_list(
            "scope_unit_id", "item_id"
        )
    )
    items_by_unit = defaultdict(set)
    for uid, item_id in positions:
        items_by_unit[uid].add(item_id)

    children = []
    for child in unit.children.all():
        child_subtree = child.subtree_ids()
        children.append(
            {
                "id": str(child.id),
                "name": child.name,
                "unit_type": _unit_type_dict(child),
                "direct_item_count": len(items_by_unit.get(child.id, set())),
                "direct_subunit_count": child.children.count(),
                "below_par_count": sum(
                    below_par_by_unit.get(uid, 0) for uid in child_subtree
                ),
            }
        )
    children.sort(key=lambda c: c["name"].lower())

    return {
        "id": str(unit.id),
        "name": unit.name,
        "description": unit.description,
        "unit_type": _unit_type_dict(unit),
        "parent": str(unit.parent_id) if unit.parent_id else None,
        "subtree_item_count": len(positions),
        "subtree_below_par_count": len(low_pairs),
        "children": children,
        "items": _build_unit_items(unit, low_pairs),
    }
```

- [ ] **Step 4: Run the whole overview + schema suite to verify it passes**

Run: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory/tests/test_unit_overview_api.py apps/inventory/tests/test_inventory_schema.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/api add apps/inventory/services.py apps/inventory/tests/test_unit_overview_api.py
git -C /Users/brandon/repos/inventory-app/api commit -m "feat: add child summaries and subtree roll-ups to unit overview"
```

---

## Task 4: Frontend data layer — types, api function, query hook

**Files:**
- Modify: `app` repo `src/features/inventory/types.ts`
- Modify: `src/features/inventory/api.ts`
- Modify: `src/features/inventory/queries.ts`

**Interfaces:**
- Produces: `UnitOverview`, `SubUnitSummary`, `OverviewItem`, `UnitTypeRef`, `UomRef` types.
- Produces: `fetchUnitOverview(orgId, unitId) -> Promise<UnitOverview>`.
- Produces: `inventoryKeys.overview(orgId, unitId)` and `useUnitOverviewQuery(orgId?, unitId?)`.

- [ ] **Step 1: Add the types**

In `src/features/inventory/types.ts`, append:

```typescript
/** A unit-type reference expanded to id + name (overview payloads). */
export interface UnitTypeRef {
  id: string;
  name: string;
}

/** A unit-of-measure reference expanded for display. */
export interface UomRef {
  id: string;
  abbreviation: string;
  name: string;
}

/**
 * One item held directly in a unit, as returned by the overview endpoint.
 * Quantities are decimal strings (DRF). `children` nests sub-items (Item.parent);
 * a non-empty `children` marks a container/kit row. `par` is null when the item
 * has stock but no par line here.
 */
export interface OverviewItem {
  id: string;
  name: string;
  sku: string;
  description: string;
  tracks_expiration: boolean;
  on_hand: string;
  par: string | null;
  min: string | null;
  unit_of_measure: UomRef | null;
  nearest_expiration: string | null; // ISO date
  below_par: boolean;
  children: OverviewItem[];
}

/** A direct child unit summarized for a link card. Counts are direct-only; the
 *  below-par count spans the child's whole subtree. */
export interface SubUnitSummary {
  id: string;
  name: string;
  unit_type: UnitTypeRef | null;
  direct_item_count: number;
  direct_subunit_count: number;
  below_par_count: number;
}

/** Aggregated payload for the location-detail screen. Header counts
 *  (`subtree_*`) span this unit's whole subtree; `items`/`children` are direct. */
export interface UnitOverview {
  id: string;
  name: string;
  description: string;
  unit_type: UnitTypeRef | null;
  parent: string | null;
  subtree_item_count: number;
  subtree_below_par_count: number;
  children: SubUnitSummary[];
  items: OverviewItem[];
}
```

- [ ] **Step 2: Add the api function**

In `src/features/inventory/api.ts`, add `UnitOverview` to the type import from `./types`, and add:

```typescript
/**
 * Aggregated overview of one unit for the location-detail screen: basics,
 * subtree roll-ups, direct child summaries, and direct items nested by parent.
 */
export async function fetchUnitOverview(
  orgId: string,
  unitId: string,
): Promise<UnitOverview> {
  const { data } = await apiClient.get<UnitOverview>(
    `/api/organizations/${orgId}/units/${unitId}/overview/`,
  );
  return data;
}
```

- [ ] **Step 3: Add the query key + hook**

In `src/features/inventory/queries.ts`, import `fetchUnitOverview` alongside the others, add the key, and the hook:

```typescript
// in inventoryKeys:
  overview: (orgId: string, unitId: string) =>
    [...inventoryKeys.all, "overview", orgId, unitId] as const,
```

```typescript
/** One unit's aggregated overview (items + child units). Idle until both an org
 *  id and a unit id are known. */
export function useUnitOverviewQuery(
  orgId: string | undefined,
  unitId: string | undefined,
) {
  return useQuery({
    queryKey: inventoryKeys.overview(orgId ?? "", unitId ?? ""),
    queryFn: () => fetchUnitOverview(orgId as string, unitId as string),
    enabled: !!orgId && !!unitId,
  });
}
```

- [ ] **Step 4: Typecheck and lint**

Run: `cd /Users/brandon/repos/inventory-app/app && npx tsc --noEmit && npm run lint`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/app add src/features/inventory/types.ts src/features/inventory/api.ts src/features/inventory/queries.ts
git -C /Users/brandon/repos/inventory-app/app commit -m "feat: add unit overview types, api, and query hook"
```

---

## Task 5: Row-model builder + presentational components

Invoke the **theming** and **web-styling** skills first; reconcile every class name and `colors.*` key with `src/theme/theme-tokens.ts`.

**Files:**
- Create: `src/features/inventory/screens/location-detail-rows.ts`
- Create: `src/features/inventory/components/LocationDetailHeader.tsx`
- Create: `src/features/inventory/components/SubUnitCard.tsx`
- Create: `src/features/inventory/components/ItemRow.tsx`
- Create: `src/features/inventory/components/KitRow.tsx`
- Create: `src/features/inventory/components/LocationDetailEmpty.tsx`

**Interfaces:**
- Consumes: `OverviewItem`, `SubUnitSummary` from Task 4.
- Produces: `DetailRow` union + `buildDetailRows(children, items, expanded) -> DetailRow[]`.
- Produces: `LocationDetailHeader`, `SubUnitCard`, `ItemRow`, `KitRow`, `LocationDetailEmpty` components (props below).

- [ ] **Step 1: Row-model builder**

Create `src/features/inventory/screens/location-detail-rows.ts`:

```typescript
import type { OverviewItem, SubUnitSummary } from "../types";

/** A single FlashList row. `item` is a leaf or a kit header; `subitem` is a
 *  nested child shown only while its kit is expanded. */
export type DetailRow =
  | { key: string; kind: "subunit"; data: SubUnitSummary }
  | { key: string; kind: "item"; data: OverviewItem }
  | { key: string; kind: "subitem"; data: OverviewItem; parentId: string };

/** Flatten child units then items into rows. A kit's sub-items are appended
 *  right after it only when its id is in `expanded`. */
export function buildDetailRows(
  children: SubUnitSummary[],
  items: OverviewItem[],
  expanded: Set<string>,
): DetailRow[] {
  const rows: DetailRow[] = [];
  for (const child of children) {
    rows.push({ key: `subunit:${child.id}`, kind: "subunit", data: child });
  }
  for (const item of items) {
    rows.push({ key: `item:${item.id}`, kind: "item", data: item });
    if (item.children.length > 0 && expanded.has(item.id)) {
      for (const sub of item.children) {
        rows.push({
          key: `subitem:${sub.id}`,
          kind: "subitem",
          data: sub,
          parentId: item.id,
        });
      }
    }
  }
  return rows;
}

/** Format a decimal string for display, dropping trailing zeros ("2.00" -> "2"). */
export function formatQty(value: string): string {
  return String(Number(value));
}

/** "2026-07-01" -> "Jul 26". */
export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

/** Subtitle for an item row: nearest expiry for expiration-tracked items,
 *  else sku/description, else null. */
export function itemSubtitle(item: OverviewItem): string | null {
  if (item.tracks_expiration && item.nearest_expiration) {
    return `Exp ${formatMonthYear(item.nearest_expiration)}`;
  }
  return item.sku || item.description || null;
}
```

- [ ] **Step 2: LocationDetailHeader**

Create `src/features/inventory/components/LocationDetailHeader.tsx`:

```tsx
import { View } from "react-native";

import { Text } from "@/components/ui/Text";

/** Big title + subtree roll-up line (unit type · N items · M below par). */
export function LocationDetailHeader({
  name,
  unitTypeName,
  itemCount,
  belowParCount,
}: {
  name: string;
  unitTypeName: string | null;
  itemCount: number;
  belowParCount: number;
}) {
  const meta = [
    unitTypeName,
    `${itemCount} ${itemCount === 1 ? "item" : "items"}`,
  ].filter(Boolean);
  return (
    <View className="gap-1 px-4 pb-3 pt-2">
      <Text variant="h1">{name}</Text>
      <Text variant="bodySmall" tone="muted">
        {meta.join(" · ")}
        {belowParCount > 0 ? (
          <Text variant="bodySmall" tone="warning" className="font-semibold">
            {` · ${belowParCount} below par`}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}
```

- [ ] **Step 3: SubUnitCard**

Create `src/features/inventory/components/SubUnitCard.tsx`:

```tsx
import { Link } from "expo-router";
import { ChevronRight, TriangleAlert } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { SubUnitSummary } from "../types";

/** A tappable card linking into a child unit's own detail screen. */
export function SubUnitCard({ data }: { data: SubUnitSummary }) {
  const colors = useThemeColors();
  const meta = [`${data.direct_item_count} ${data.direct_item_count === 1 ? "item" : "items"}`];
  if (data.direct_subunit_count > 0) {
    meta.push(
      `${data.direct_subunit_count} ${data.direct_subunit_count === 1 ? "sub-unit" : "sub-units"}`,
    );
  }
  return (
    <Link href={{ pathname: "/locations/[id]", params: { id: data.id } }} asChild>
      <Pressable className="flex-row items-center gap-3 rounded-brand-card border border-border bg-card px-4 py-3 active:opacity-70">
        <View className="flex-1 gap-0.5">
          <Text variant="body" className="font-semibold">
            {data.name}
          </Text>
          <Text variant="caption" tone="muted">
            {meta.join(" · ")}
          </Text>
        </View>
        {data.below_par_count > 0 ? (
          <View className="flex-row items-center gap-1">
            <TriangleAlert size={14} color={colors.warning} />
            <Text variant="caption" tone="warning" className="font-semibold">
              {data.below_par_count}
            </Text>
          </View>
        ) : null}
        <ChevronRight size={18} color={colors.textMuted} />
      </Pressable>
    </Link>
  );
}
```

- [ ] **Step 4: ItemRow**

Create `src/features/inventory/components/ItemRow.tsx`:

```tsx
import { TriangleAlert } from "lucide-react-native";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { OverviewItem } from "../types";
import { formatQty, itemSubtitle } from "../screens/location-detail-rows";

/** A leaf item row: name + subtitle on the left, on-hand/par + uom on the right. */
export function ItemRow({ data, nested = false }: { data: OverviewItem; nested?: boolean }) {
  const colors = useThemeColors();
  const subtitle = itemSubtitle(data);
  const qty =
    data.par !== null
      ? `${formatQty(data.on_hand)}/${formatQty(data.par)}`
      : formatQty(data.on_hand);
  return (
    <View
      className={`flex-row items-center gap-3 border-b border-border bg-card px-4 py-3 ${nested ? "pl-10" : ""}`}
    >
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold">
          {data.name}
        </Text>
        {data.below_par ? (
          <View className="flex-row items-center gap-1">
            <TriangleAlert size={12} color={colors.warning} />
            <Text variant="caption" tone="warning" className="font-semibold">
              Below par
            </Text>
          </View>
        ) : subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="items-end">
        <Text variant="body" className="font-semibold">
          {qty}
        </Text>
        {data.unit_of_measure ? (
          <Text variant="caption" tone="muted">
            {data.unit_of_measure.abbreviation}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
```

- [ ] **Step 5: KitRow**

Create `src/features/inventory/components/KitRow.tsx`:

```tsx
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/hooks/useThemeColors";

import type { OverviewItem } from "../types";

/** A container item (has sub-items). Tapping toggles its sub-item rows. */
export function KitRow({
  data,
  expanded,
  onToggle,
}: {
  data: OverviewItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  const colors = useThemeColors();
  const n = data.children.length;
  return (
    <Pressable
      onPress={onToggle}
      className="flex-row items-center gap-3 border-b border-border bg-card px-4 py-3 active:opacity-70"
    >
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-semibold">
          {data.name}
        </Text>
        <Text variant="caption" tone="muted">
          {n} {n === 1 ? "sub-item" : "sub-items"} to track
        </Text>
      </View>
      {expanded ? (
        <ChevronUp size={18} color={colors.textMuted} />
      ) : (
        <ChevronDown size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}
```

- [ ] **Step 6: LocationDetailEmpty**

Create `src/features/inventory/components/LocationDetailEmpty.tsx`:

```tsx
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** Shown when a unit has no items and no sub-units. */
export function LocationDetailEmpty({
  onAddItems,
  onCreateSubdivision,
}: {
  onAddItems: () => void;
  onCreateSubdivision: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-4 px-8 py-16">
      <Text variant="h3" className="text-center">
        Nothing here yet
      </Text>
      <Text tone="muted" className="text-center">
        Add items to this location, or divide it into sub-units to organize where
        things live.
      </Text>
      <View className="w-full max-w-xs gap-3">
        <Button label="Add items" variant="primary" onPress={onAddItems} />
        <Button
          label="Create a subdivision"
          variant="secondary"
          onPress={onCreateSubdivision}
        />
      </View>
    </View>
  );
}
```

- [ ] **Step 7: Typecheck and lint**

Run: `cd /Users/brandon/repos/inventory-app/app && npx tsc --noEmit && npm run lint`
Expected: no errors. (Confirm `colors.warning`, `colors.textMuted`, `tone="warning"`, and `rounded-brand-card` exist per the theming skill; adjust if the palette uses different keys.)

- [ ] **Step 8: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/app add src/features/inventory/screens/location-detail-rows.ts src/features/inventory/components/LocationDetailHeader.tsx src/features/inventory/components/SubUnitCard.tsx src/features/inventory/components/ItemRow.tsx src/features/inventory/components/KitRow.tsx src/features/inventory/components/LocationDetailEmpty.tsx
git -C /Users/brandon/repos/inventory-app/app commit -m "feat: add location-detail row model and presentational components"
```

---

## Task 6: LocationDetailScreen — wire query, list, states, navigation

**Files:**
- Create: `src/features/inventory/screens/LocationDetailScreen.tsx`
- Modify: `src/app/(protected)/(tab1)/locations/[id].tsx` (replace stub with re-export)

**Interfaces:**
- Consumes: `useUnitOverviewQuery` (Task 4), `buildDetailRows` + components (Task 5).
- Consumes (Task 7, forward reference): route `"/locations/create-subdivision"` with params `{ parent, parentName }`. Until Task 7 lands, the button still compiles (it's a `router.push`); the route resolves after Task 7.

- [ ] **Step 1: Create the screen**

Create `src/features/inventory/screens/LocationDetailScreen.tsx`:

```tsx
import { FlashList } from "@shopify/flash-list";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getErrorMessage } from "@/lib/api-error";

import { ItemRow } from "../components/ItemRow";
import { KitRow } from "../components/KitRow";
import { LocationDetailEmpty } from "../components/LocationDetailEmpty";
import { LocationDetailHeader } from "../components/LocationDetailHeader";
import { SubUnitCard } from "../components/SubUnitCard";
import { useUnitOverviewQuery } from "../queries";
import { buildDetailRows } from "./location-detail-rows";

/**
 * Location detail: one unit's direct items + link cards to its child units.
 * Recursive — tapping a child card opens this same screen for that child. Header
 * counts span the whole subtree so below-par is visible without drilling in.
 */
export function LocationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { orgId } = useActiveOrganization();
  const overviewQuery = useUnitOverviewQuery(orgId, id);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const overview = overviewQuery.data;
  const rows = useMemo(
    () => (overview ? buildDetailRows(overview.children, overview.items, expanded) : []),
    [overview, expanded],
  );

  const toggle = (itemId: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });

  const goCreateSubdivision = () =>
    router.push({
      pathname: "/locations/create-subdivision",
      params: { parent: id, parentName: overview?.name ?? "" },
    });

  const comingSoon = () =>
    toast.show({
      variant: "info",
      title: "Coming soon",
      message: "Adding items isn't ready yet.",
    });

  const isEmpty =
    !!overview && overview.items.length === 0 && overview.children.length === 0;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: overview?.name ?? "Location",
          headerRight: () => (
            <Pressable onPress={goCreateSubdivision} hitSlop={8} className="active:opacity-60">
              <Plus size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />

      {overviewQuery.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : overviewQuery.isError ? (
        <View className="flex-1 items-center justify-center gap-4 px-8">
          <Text tone="muted" className="text-center">
            {getErrorMessage(overviewQuery.error)}
          </Text>
          <Button label="Try again" variant="secondary" onPress={() => overviewQuery.refetch()} />
        </View>
      ) : isEmpty ? (
        <>
          <LocationDetailHeader
            name={overview.name}
            unitTypeName={overview.unit_type?.name ?? null}
            itemCount={overview.subtree_item_count}
            belowParCount={overview.subtree_below_par_count}
          />
          <LocationDetailEmpty onAddItems={comingSoon} onCreateSubdivision={goCreateSubdivision} />
        </>
      ) : (
        <FlashList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item: row }) => {
            if (row.kind === "subunit") return <SubUnitCard data={row.data} />;
            if (row.kind === "subitem") return <ItemRow data={row.data} nested />;
            if (row.data.children.length > 0) {
              return (
                <KitRow
                  data={row.data}
                  expanded={expanded.has(row.data.id)}
                  onToggle={() => toggle(row.data.id)}
                />
              );
            }
            return <ItemRow data={row.data} />;
          }}
          ItemSeparatorComponent={() => <View className="h-px" />}
          ListHeaderComponent={
            <LocationDetailHeader
              name={overview.name}
              unitTypeName={overview.unit_type?.name ?? null}
              itemCount={overview.subtree_item_count}
              belowParCount={overview.subtree_below_par_count}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: insets.bottom + 24,
          }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}
```

Note: a mixed list of gapped sub-unit cards and contiguous bordered item rows is intentionally simple here. During Step 3 (browser verification), refine spacing/grouping toward the mockup using the `frontend-design`/`theming` skills — e.g. give `subunit` rows bottom margin and group item rows inside a `rounded-brand-card` block — without changing the data flow.

- [ ] **Step 2: Replace the route stub**

Replace the entire contents of `src/app/(protected)/(tab1)/locations/[id].tsx` with:

```tsx
export { LocationDetailScreen as default } from "@/features/inventory/screens/LocationDetailScreen";
```

- [ ] **Step 3: Typecheck, lint, and verify in the browser**

Run: `cd /Users/brandon/repos/inventory-app/app && npx tsc --noEmit && npm run lint`
Expected: no errors.

Then invoke the **web-styling** skill and run `npm run web`. Navigate Inventory → a location. Verify: header shows name + subtree counts + below-par; sub-unit cards navigate and recurse; items show on-hand/par + uom; a kit expands/collapses; below-par badges render; loading/error/empty states appear. Fix layout issues before committing.

Note: the "+" and "Create a subdivision" buttons navigate to `/locations/create-subdivision`, which does not exist until Task 7 — tapping them will fail to resolve a route for now. That's expected; verify everything else. The "Add items" coming-soon toast does work now.

- [ ] **Step 4: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/app add "src/features/inventory/screens/LocationDetailScreen.tsx" "src/app/(protected)/(tab1)/locations/[id].tsx"
git -C /Users/brandon/repos/inventory-app/app commit -m "feat: build location detail screen"
```

---

## Task 7: Create-subdivision flow (shared UnitForm)

**Files:**
- Create: `src/features/inventory/components/UnitForm.tsx`
- Modify: `src/features/inventory/screens/CreateLocationScreen.tsx` (use `UnitForm`)
- Create: `src/features/inventory/screens/CreateSubdivisionScreen.tsx`
- Create: `src/app/(protected)/(tab1)/locations/create-subdivision.tsx`
- Modify: `src/features/inventory/types.ts` (`CreateInventoryUnitRequest.parent?`)
- Modify: `src/features/inventory/mutations.ts` (invalidate parent overview)
- Modify: `src/features/inventory/schemas.ts` (generic name message)
- Modify: `src/app/(protected)/(tab1)/_layout.tsx` (register route title — only if screens are enumerated there)

**Interfaces:**
- Consumes: `useCreateInventoryUnitMutation`, `createLocationSchema`/`CreateLocationInput`, `UnitTypePicker`, `CreateUnitTypeSheet`, `useUnitTypesQuery`.
- Produces: `UnitForm` component; `CreateSubdivisionScreen`; route `/locations/create-subdivision`.

- [ ] **Step 1: Extend the request type**

In `src/features/inventory/types.ts`, add `parent?` to `CreateInventoryUnitRequest`:

```typescript
export interface CreateInventoryUnitRequest {
  name: string;
  unit_type: string;
  description?: string;
  parent?: string; // set when creating a subdivision (nests the new unit)
}
```

- [ ] **Step 2: Invalidate the parent's overview on create**

Replace `useCreateInventoryUnitMutation` in `src/features/inventory/mutations.ts` with:

```typescript
export function useCreateInventoryUnitMutation(orgId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateInventoryUnitRequest) =>
      createInventoryUnit(orgId as string, payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.units(orgId ?? "") });
      // A subdivision changes its parent's detail (new card + counts).
      if (created.parent) {
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.overview(orgId ?? "", created.parent),
        });
      }
    },
  });
}
```

- [ ] **Step 3: Generic name validation message**

In `src/features/inventory/schemas.ts`, change the `name` field's required message from its location-specific wording (e.g. `"Location name is required"`) to `"Name is required"` so the shared form reads correctly for subdivisions. Leave field names unchanged.

- [ ] **Step 4: Extract `UnitForm`**

Create `src/features/inventory/components/UnitForm.tsx` (the form body lifted out of `CreateLocationScreen`, parameterized):

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react-native";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { TextInput } from "@/components/ui/TextInput";
import { useToast } from "@/components/ui/Toast";
import { useThemeColors } from "@/hooks/useThemeColors";

import { CreateUnitTypeSheet, type CreateUnitTypeSheetRef } from "./CreateUnitTypeSheet";
import { UnitTypePicker } from "./UnitTypePicker";
import { useUnitTypesQuery } from "../queries";
import { createLocationSchema, type CreateLocationInput } from "../schemas";

export interface UnitFormValues {
  name: string;
  unitType: string;
  description?: string;
}

export interface UnitFormProps {
  orgId: string | undefined;
  introCopy: string;
  nameLabel: string;
  namePlaceholder: string;
  submitLabel: string;
  submitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: UnitFormValues) => void;
}

/** Shared unit form: unit-type picker (with inline create), name, description.
 *  Powers both create-location and create-subdivision. */
export function UnitForm({
  orgId,
  introCopy,
  nameLabel,
  namePlaceholder,
  submitLabel,
  submitting,
  errorMessage,
  onSubmit,
}: UnitFormProps) {
  const colors = useThemeColors();
  const toast = useToast();
  const unitTypesQuery = useUnitTypesQuery(orgId);
  const unitTypeSheetRef = useRef<CreateUnitTypeSheetRef>(null);

  const { control, handleSubmit, formState, setValue } = useForm<CreateLocationInput>({
    resolver: zodResolver(createLocationSchema),
    defaultValues: { unitType: "", name: "", description: "" },
    mode: "onChange",
  });

  const handleUnitTypeCreated = (unitType: { id: string }) => {
    setValue("unitType", unitType.id, { shouldValidate: true, shouldDirty: true });
    toast.show({ variant: "success", title: "Success", message: "Unit type created" });
  };

  const submit = handleSubmit((values) => {
    const description = values.description?.trim();
    onSubmit({
      name: values.name.trim(),
      unitType: values.unitType,
      ...(description ? { description } : {}),
    });
  });

  return (
    <>
      <View className="w-full max-w-md gap-6 self-center">
        <Text tone="muted">{introCopy}</Text>

        <View className="gap-4">
          <View className="gap-2">
            <Controller
              control={control}
              name="unitType"
              render={({ field: { onChange, value } }) => (
                <UnitTypePicker
                  value={value}
                  onChange={onChange}
                  unitTypes={unitTypesQuery.data?.results ?? []}
                  isPending={unitTypesQuery.isPending && !!orgId}
                  isError={unitTypesQuery.isError}
                  error={formState.errors.unitType?.message}
                  onCreateType={() => unitTypeSheetRef.current?.present()}
                />
              )}
            />
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              onPress={() => unitTypeSheetRef.current?.present()}
              className="self-start active:opacity-70"
            >
              <Text variant="bodySmall" tone="muted">
                Don&apos;t see the unit type you need?{" "}
                <Text variant="bodySmall" tone="primary" className="font-semibold">
                  Create a new type
                </Text>
              </Text>
            </Pressable>
          </View>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label={nameLabel}
                icon={<MapPin size={16} color={colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={formState.errors.name?.message}
                placeholder={namePlaceholder}
                autoCapitalize="words"
                returnKeyType="next"
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <View className="gap-1.5">
                <Text variant="label" tone="muted">
                  Description
                  <Text variant="label" tone="muted" className="opacity-60">
                    {" "}
                    (Optional)
                  </Text>
                </Text>
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={formState.errors.description?.message}
                  placeholder="What's kept here, or how to find it?"
                  multiline
                  numberOfLines={4}
                />
              </View>
            )}
          />
        </View>

        {errorMessage ? (
          <Text variant="bodySmall" tone="error">
            {errorMessage}
          </Text>
        ) : null}

        <Button
          label={submitLabel}
          onPress={submit}
          loading={submitting}
          disabled={!formState.isValid || !orgId}
        />
      </View>

      <CreateUnitTypeSheet ref={unitTypeSheetRef} orgId={orgId} onCreated={handleUnitTypeCreated} />
    </>
  );
}
```

- [ ] **Step 5: Refactor `CreateLocationScreen` to use `UnitForm`**

Replace `src/features/inventory/screens/CreateLocationScreen.tsx` with:

```tsx
import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { getErrorMessage } from "@/lib/api-error";

import { UnitForm } from "../components/UnitForm";
import { useCreateInventoryUnitMutation } from "../mutations";

/** Create a top-level location, then pop back to the Inventory list. */
export function CreateLocationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { orgId } = useActiveOrganization();
  const createMutation = useCreateInventoryUnitMutation(orgId);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <UnitForm
          orgId={orgId}
          introCopy="Locations are the rooms, vehicles, or sites where your items live."
          nameLabel="Location name"
          namePlaceholder="e.g. Garage, Van #2, Storage room"
          submitLabel="Create location"
          submitting={createMutation.isPending}
          errorMessage={createMutation.isError ? getErrorMessage(createMutation.error) : null}
          onSubmit={(values) =>
            createMutation.mutate(
              {
                name: values.name,
                unit_type: values.unitType,
                ...(values.description ? { description: values.description } : {}),
              },
              {
                onSuccess: () => {
                  toast.show({ variant: "success", title: "Success", message: "Location created" });
                  if (router.canGoBack()) router.back();
                  else router.replace("/");
                },
              },
            )
          }
        />
      </ScrollView>
    </View>
  );
}
```

- [ ] **Step 6: Create `CreateSubdivisionScreen`**

Create `src/features/inventory/screens/CreateSubdivisionScreen.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/ui/Toast";
import { useActiveOrganization } from "@/features/organizations/hooks";
import { getErrorMessage } from "@/lib/api-error";

import { UnitForm } from "../components/UnitForm";
import { useCreateInventoryUnitMutation } from "../mutations";

/** Create a sub-unit nested under `parent`, then pop back to that unit's detail. */
export function CreateSubdivisionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { parent, parentName } = useLocalSearchParams<{ parent: string; parentName?: string }>();
  const { orgId } = useActiveOrganization();
  const createMutation = useCreateInventoryUnitMutation(orgId);

  const intro = parentName
    ? `A subdivision organizes where items live inside ${parentName}.`
    : "A subdivision organizes where items live inside this location.";

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow px-6 pb-8 pt-6"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <UnitForm
          orgId={orgId}
          introCopy={intro}
          nameLabel="Subdivision name"
          namePlaceholder="e.g. Airway cabinet, Top shelf, Drawer 2"
          submitLabel="Create subdivision"
          submitting={createMutation.isPending}
          errorMessage={createMutation.isError ? getErrorMessage(createMutation.error) : null}
          onSubmit={(values) =>
            createMutation.mutate(
              {
                name: values.name,
                unit_type: values.unitType,
                parent,
                ...(values.description ? { description: values.description } : {}),
              },
              {
                onSuccess: () => {
                  toast.show({ variant: "success", title: "Success", message: "Subdivision created" });
                  if (router.canGoBack()) router.back();
                  else router.replace("/");
                },
              },
            )
          }
        />
      </ScrollView>
    </View>
  );
}
```

- [ ] **Step 7: Add the route + register its title**

Create `src/app/(protected)/(tab1)/locations/create-subdivision.tsx`:

```tsx
export { CreateSubdivisionScreen as default } from "@/features/inventory/screens/CreateSubdivisionScreen";
```

Open `src/app/(protected)/(tab1)/_layout.tsx`. If it enumerates screens with `<Stack.Screen ...>` (as it likely does for `locations/create`), add a matching entry so the header title reads well:

```tsx
<Stack.Screen name="locations/create-subdivision" options={{ title: "New subdivision", presentation: "modal" }} />
```

Mirror the exact `options` style used by the existing `locations/create` entry (presentation, headerBackTitle, etc.). If the layout does not enumerate screens, file-based routing registers it automatically — skip this edit.

- [ ] **Step 8: Typecheck, lint, and verify in the browser**

Run: `cd /Users/brandon/repos/inventory-app/app && npx tsc --noEmit && npm run lint`
Expected: no errors.

Then `npm run web`: from a location's detail, tap the header "+" (and, on an empty unit, the "Create a subdivision" button). Create a subdivision; confirm it returns to the detail screen and the new sub-unit card appears with correct counts (parent overview invalidation). Confirm create-location still works unchanged.

- [ ] **Step 9: Commit**

```bash
git -C /Users/brandon/repos/inventory-app/app add src/features/inventory/components/UnitForm.tsx src/features/inventory/screens/CreateLocationScreen.tsx src/features/inventory/screens/CreateSubdivisionScreen.tsx "src/app/(protected)/(tab1)/locations/create-subdivision.tsx" src/features/inventory/types.ts src/features/inventory/mutations.ts src/features/inventory/schemas.ts "src/app/(protected)/(tab1)/_layout.tsx"
git -C /Users/brandon/repos/inventory-app/app commit -m "feat: add create-subdivision flow with shared unit form"
```

---

## Final verification

- [ ] Backend: `cd /Users/brandon/repos/inventory-app/api && python -m pytest apps/inventory -q` — all pass.
- [ ] Frontend: `cd /Users/brandon/repos/inventory-app/app && npx tsc --noEmit && npm run lint` — clean.
- [ ] Manual (web): browse Inventory → location → sub-unit (recursion); expand a kit; see below-par at every level; create a subdivision from both the header "+" and the empty state; "Add items" shows the coming-soon toast.
- [ ] Backend branch `feat/unit-overview-endpoint` is ready to merge/PR in the api repo (its own review + merge, separate from the app repo).
