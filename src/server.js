import http from "node:http";

const posts = [];
let nextId = 1;

export function createServer() {
  return http.createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");

    const send = (status, data) => {
      res.writeHead(status);
      res.end(JSON.stringify(data));
    };

    if (req.method === "GET" && req.url === "/health") {
      return send(200, { status: "ok" });
    }

    if (req.method === "GET" && req.url === "/api/posts") {
      return send(200, posts);
    }

    const getPostMatch = req.url?.match(/^\/api\/posts\/(\d+)$/);

    if (req.method === "GET" && getPostMatch) {
      const postId = Number(getPostMatch[1]);

      const post = posts.find((p) => p.id === postId);

      if (!post) {
        return send(404, { error: "Post not found" });
      }

      return send(200, post);
    }

    if (req.method === "PATCH" && getPostMatch) {
      const post = posts.find((p) => p.id === Number(getPostMatch[1]));

      if (!post) {
        return send(404, { error: "Post not found" });
      }

      let body = "";

      for await (const chunk of req) {
        body += chunk;
      }

      let data;

      try {
        data = JSON.parse(body);
      } catch {
        return send(400, { error: "Invalid JSON" });
      }

      if (
        typeof data?.text !== "string" ||
        !data.text.trim() ||
        data.text.length > 280
      ) {
        return send(400, {
          error: "Post must contain 1-280 characters",
        });
      }

      post.text = data.text.trim();
      return send(200, post);
    }

    if (req.method === "POST" && req.url === "/api/posts") {
      let body = "";

      for await (const chunk of req) {
        body += chunk;
      }

      let data;

      try {
        data = JSON.parse(body);
      } catch {
        return send(400, { error: "Invalid JSON" });
      }

      if (
        typeof data.text !== "string" ||
        !data.text.trim() ||
        data.text.length > 280
      ) {
        return send(400, {
          error: "Post must contain 1-280 characters",
        });
      }

      const post = {
        id: nextId++,
        text: data.text.trim(),
        likes: 0,
        createdAt: new Date().toISOString(),
      };

      posts.unshift(post);
      return send(201, post);
    }

    const likeMatch = req.url?.match(/^\/api\/posts\/(\d+)\/like$/);

    if (req.method === "POST" && likeMatch) {
      const post = posts.find((p) => p.id === Number(likeMatch[1]));

      if (!post) {
        return send(404, { error: "Post not found" });
      }

      post.likes++;
      return send(200, post);
    }

    const deleteMatch = req.url?.match(/^\/api\/posts\/(\d+)$/);

    if (req.method === "DELETE" && deleteMatch) {
      const index = posts.findIndex((p) => p.id === Number(deleteMatch[1]));

      if (index === -1) {
        return send(404, { error: "Post not found" });
      }

      posts.splice(index, 1);
      return send(204, null);
    }

    return send(404, { error: "Not found" });
  });
}

if (process.argv[1]?.endsWith("server.js")) {
  const port = Number(process.env.PORT || 3000);

  createServer().listen(port, () => {
    console.log(`Mini Twitter running on port ${port}`);
  });
}
