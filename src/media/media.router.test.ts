import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created in this order, so a later title is newer.
  const ITEMS = [
    { title: "Rated 3 old", type: "book", status: "completed", rating: 3 },
    { title: "Planned old", type: "book", status: "planned" },
    { title: "Rated 5", type: "movie", status: "completed", rating: 5 },
    { title: "Rated 1", type: "game", status: "completed", rating: 1 },
    { title: "In progress", type: "series", status: "in_progress" },
    { title: "Rated 3 new", type: "book", status: "completed", rating: 3 },
    { title: "Planned new", type: "game", status: "planned" },
  ];

  const DESC = [
    "Rated 5",
    "Rated 3 new",
    "Rated 3 old",
    "Rated 1",
    "Planned new",
    "In progress",
    "Planned old",
  ];

  const ASC = [
    "Planned new",
    "In progress",
    "Planned old",
    "Rated 1",
    "Rated 3 new",
    "Rated 3 old",
    "Rated 5",
  ];

  const NEWEST_FIRST = ITEMS.map((item) => item.title).reverse();

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  beforeEach(async () => {
    for (const item of ITEMS) {
      await agent.post("/media").send(item);
    }
  });

  it("orders from rating 5 down, then items without a rating", async () => {
    expect(await titles("?sort=rating&order=desc")).toEqual(DESC);
  });

  it("orders items without a rating first, then from rating 1 up", async () => {
    expect(await titles("?sort=rating&order=asc")).toEqual(ASC);
  });

  it("uses the descending order when order is missing", async () => {
    expect(await titles("?sort=rating")).toEqual(DESC);
  });

  it("keeps the newest first order without sort", async () => {
    expect(await titles("")).toEqual(NEWEST_FIRST);
  });

  it("ignores a valid order without sort", async () => {
    expect(await titles("?order=asc")).toEqual(NEWEST_FIRST);
  });

  it("accepts sort and order values in any letter case", async () => {
    expect(await titles("?sort=RATING&order=Asc")).toEqual(ASC);
  });

  it("uses the last value of a repeated parameter", async () => {
    expect(await titles("?sort=rating&order=asc&order=desc")).toEqual(DESC);
  });

  it("combines sort with the status filter", async () => {
    expect(await titles("?status=completed&sort=rating&order=asc")).toEqual([
      "Rated 1",
      "Rated 3 new",
      "Rated 3 old",
      "Rated 5",
    ]);
    expect(await titles("?status=planned&sort=rating")).toEqual([
      "Planned new",
      "Planned old",
    ]);
  });

  it("pages through the sorted list without repeats or gaps", async () => {
    const pages = [];
    for (let page = 1; page <= 4; page += 1) {
      const res = await agent.get(
        `/media?sort=rating&order=asc&perPage=2&page=${page}`,
      );
      pages.push(res.body as { items: { title: string }[] });
    }
    const unsorted = await agent.get("/media?perPage=2");
    const { totalItems, totalPages } = unsorted.body as {
      totalItems: number;
      totalPages: number;
    };

    expect(pages.flatMap((page) => page.items.map((i) => i.title))).toEqual(
      ASC,
    );
    expect(pages[0]).toMatchObject({
      page: 1,
      perPage: 2,
      totalItems,
      totalPages,
    });
    expect(pages[3]?.items).toHaveLength(1);

    const after = await agent.get("/media?sort=rating&perPage=2&page=5");
    expect(after.body).toMatchObject({ items: [], totalItems: 7 });
  });

  it("orders newest first when no item has a rating", async () => {
    await prisma.mediaItem.deleteMany({ where: { rating: { not: null } } });

    expect(await titles("?sort=rating&order=asc")).toEqual([
      "Planned new",
      "In progress",
      "Planned old",
    ]);
  });

  it.each([
    ["?sort=title", "sort"],
    ["?sort=", "sort"],
    ["?sort=rating&sort=title", "sort"],
    ["?sort=rating&order=up", "order"],
    ["?order=up", "order"],
  ])("rejects %s with 400", async (query, field) => {
    const res = await agent.get(`/media${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("GET /media filtered by type", () => {
  // Created in this order, so a later title is newer. No games.
  const ITEMS = [
    { title: "Book rated 3", type: "book", status: "completed", rating: 3 },
    { title: "Movie rated 4", type: "movie", status: "completed", rating: 4 },
    { title: "Series in progress", type: "series", status: "in_progress" },
    { title: "Movie planned", type: "movie", status: "planned" },
    { title: "Book rated 5", type: "book", status: "completed", rating: 5 },
    { title: "Movie rated 2", type: "movie", status: "completed", rating: 2 },
    { title: "Book in progress", type: "book", status: "in_progress" },
  ];

  type ListBody = {
    items: { title: string; type: string }[];
    totalItems: number;
    totalPages: number;
  };

  async function list(query: string): Promise<ListBody> {
    const res = await agent.get(`/media${query}`);
    expect(res.status).toBe(200);
    return res.body as ListBody;
  }

  async function titles(query: string): Promise<string[]> {
    return (await list(query)).items.map((item) => item.title);
  }

  beforeEach(async () => {
    for (const item of ITEMS) {
      await agent.post("/media").send(item);
    }
  });

  it.each([
    ["book", 3],
    ["movie", 3],
    ["series", 1],
    ["game", 0],
  ])("returns only items of type %s", async (type, count) => {
    const body = await list(`?type=${type}`);

    expect(body.items).toHaveLength(count);
    expect(body.items.every((item) => item.type === type)).toBe(true);
    expect(body.totalItems).toBe(count);
  });

  it("returns items of every type without the filter", async () => {
    const body = await list("");

    expect(body.totalItems).toBe(ITEMS.length);
    expect(new Set(body.items.map((item) => item.type))).toEqual(
      new Set(["book", "movie", "series"]),
    );
  });

  it("returns an empty page with zero totals when no item matches", async () => {
    const res = await agent.get("/media?type=game");

    expect(res.body).toEqual({
      items: [],
      page: 1,
      perPage: 20,
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("keeps the newest first order", async () => {
    expect(await titles("?type=book")).toEqual([
      "Book in progress",
      "Book rated 5",
      "Book rated 3",
    ]);
  });

  it("combines type with the status filter", async () => {
    expect(await titles("?type=book&status=completed")).toEqual([
      "Book rated 5",
      "Book rated 3",
    ]);
    expect(await list("?type=book&status=planned")).toMatchObject({
      items: [],
      totalItems: 0,
    });
  });

  it("combines type with sort and order", async () => {
    expect(await titles("?type=movie&sort=rating&order=asc")).toEqual([
      "Movie planned",
      "Movie rated 2",
      "Movie rated 4",
    ]);
    expect(await titles("?type=movie&sort=rating")).toEqual([
      "Movie rated 4",
      "Movie rated 2",
      "Movie planned",
    ]);
  });

  it("pages through the filtered items without repeats or gaps", async () => {
    const first = await list("?type=book&perPage=2&page=1");
    const second = await list("?type=book&perPage=2&page=2");
    const after = await list("?type=book&perPage=2&page=3");

    expect(first).toMatchObject({ totalItems: 3, totalPages: 2 });
    expect([...first.items, ...second.items].map((i) => i.title)).toEqual([
      "Book in progress",
      "Book rated 5",
      "Book rated 3",
    ]);
    expect(after).toMatchObject({ items: [], totalItems: 3, totalPages: 2 });
  });

  it("lists an item under its current type only", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow({
      where: { title: "Series in progress" },
    });
    await agent.patch(`/media/${item.id}`).send({ type: "game" });

    expect(await titles("?type=series")).toEqual([]);
    expect(await titles("?type=game")).toEqual(["Series in progress"]);
  });

  it.each(["?type=Book", "?type=podcast", "?type=", "?type=book&type=movie"])(
    "rejects %s with 400",
    async (query) => {
      const res = await agent.get(`/media${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("message");
      expect(res.body).toHaveProperty("errors.type");
    },
  );
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when sorted by rating", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?sort=rating&order=asc");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("lists only the user's own items when filtered by type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
    expect(res.body).toHaveProperty("items.length", 1);
  });
});
