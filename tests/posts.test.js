import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../src/server.js";

test("Mini Twitter API", async (t) => {
  const server = createServer();

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(() => {
    server.close();
  });

  await t.test("GET /health returns OK", async () => {
    const response = await fetch(`${baseUrl}/health`);
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.status, "ok");
  });

  await t.test("GET /api/posts returns an empty feed", async () => {
    const response = await fetch(`${baseUrl}/api/posts`);
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(data, []);
  });

  let postId;

  await t.test("POST /api/posts creates a post", async () => {
    const response = await fetch(`${baseUrl}/api/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: "Hello from Mini Twitter!",
      }),
    });

    const data = await response.json();

    assert.equal(response.status, 201);
    assert.equal(data.text, "Hello from Mini Twitter!");
    assert.equal(data.likes, 0);

    postId = data.id;
  });

  await t.test("GET /api/posts/:id returns an existing post", async () => {
    const response = await fetch(`${baseUrl}/api/posts/${postId}`);

    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.id, postId);
    assert.equal(data.text, "Hello from Mini Twitter!");
    assert.equal(data.likes, 0);
  });

  await t.test("GET /api/posts/:id returns 404 for unknown post", async () => {
    const response = await fetch(`${baseUrl}/api/posts/999999`);

    const data = await response.json();

    assert.equal(response.status, 404);
    assert.equal(data.error, "Post not found");
  });

  await t.test("POST /api/posts rejects empty text", async () => {
    const response = await fetch(`${baseUrl}/api/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: "",
      }),
    });

    assert.equal(response.status, 400);
  });

  await t.test("POST /api/posts rejects text over 280 characters", async () => {
    const response = await fetch(`${baseUrl}/api/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: "x".repeat(281),
      }),
    });

    assert.equal(response.status, 400);
  });

  await t.test("POST /api/posts/:id/like increases likes", async () => {
    const response = await fetch(`${baseUrl}/api/posts/${postId}/like`, {
      method: "POST",
    });

    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.likes, 1);
  });

  await t.test("PATCH /api/posts/:id updates only the text", async () => {
    const original = await (await fetch(`${baseUrl}/api/posts/${postId}`)).json();
    const response = await fetch(`${baseUrl}/api/posts/${postId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: "  Edited post  ",
        id: 999,
        likes: 999,
        createdAt: "changed",
      }),
    });

    const data = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(data, { ...original, text: "Edited post" });
    assert.deepEqual(
      await (await fetch(`${baseUrl}/api/posts/${postId}`)).json(),
      data,
    );
    assert.deepEqual(await (await fetch(`${baseUrl}/api/posts`)).json(), [data]);
  });

  await t.test("PATCH /api/posts/:id accepts 280 characters", async () => {
    const response = await fetch(`${baseUrl}/api/posts/${postId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: "x".repeat(280) }),
    });

    assert.equal(response.status, 200);
    assert.equal((await response.json()).text, "x".repeat(280));
  });

  await t.test("PATCH /api/posts/:id returns 404 for unknown post", async () => {
    const response = await fetch(`${baseUrl}/api/posts/999999`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: "Edited post" }),
    });

    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, "Post not found");
  });

  await t.test("PATCH /api/posts/:id rejects invalid input", async () => {
    const original = await (await fetch(`${baseUrl}/api/posts/${postId}`)).json();
    const bodies = [
      "{}",
      "null",
      JSON.stringify({ text: null }),
      JSON.stringify({ text: 123 }),
      JSON.stringify({ text: "" }),
      JSON.stringify({ text: "   " }),
      JSON.stringify({ text: "x".repeat(281) }),
      '{"text":',
    ];

    for (const body of bodies) {
      const response = await fetch(`${baseUrl}/api/posts/${postId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body,
      });

      assert.equal(response.status, 400, `Unexpected status for ${body}`);
    }

    assert.deepEqual(
      await (await fetch(`${baseUrl}/api/posts/${postId}`)).json(),
      original,
    );
  });

  await t.test("DELETE /api/posts/:id removes a post", async () => {
    const response = await fetch(`${baseUrl}/api/posts/${postId}`, {
      method: "DELETE",
    });

    assert.equal(response.status, 204);
  });

  await t.test(
    "GET /api/posts returns an empty feed after deletion",
    async () => {
      const response = await fetch(`${baseUrl}/api/posts`);
      const data = await response.json();

      assert.deepEqual(data, []);
    },
  );
});
