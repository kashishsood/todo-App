const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const fs = require("fs");
const { v4: uuid } = require("uuid");
const path = require("path");

const app = express();
const port = 3000;

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(
  session({
    secret: "your-secret-key", // Change to a secure secret in production
    resave: false,
    saveUninitialized: true,
  })
);

// Helper functions for users.json
function getUsers() {
  if (!fs.existsSync("users.json")) {
    return [];
  }
  return JSON.parse(fs.readFileSync("users.json", "utf8"));
}

function saveUsers(users) {
  fs.writeFileSync("users.json", JSON.stringify(users, null, 2));
}

// Helper functions for tasks.json
function getTasks() {
  if (!fs.existsSync("tasks.json")) {
    return [];
  }
  return JSON.parse(fs.readFileSync("tasks.json", "utf8"));
}

function saveTasks(tasks) {
  fs.writeFileSync("tasks.json", JSON.stringify(tasks, null, 2));
}

// Serve login page
app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Handle login
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  let users = getUsers();
  const user = users.find(
    (u) => u.username === username && u.password === password
  );

  if (!user) {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <link href="/styles.css" rel="stylesheet">
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body class="bg-gradient-to-br from-blue-200 to-purple-300 flex items-center justify-center h-screen">
        <div class="bg-white p-6 rounded-lg shadow-lg">
          <h2 class="text-red-600">Invalid credentials.</h2>
          <a href="/login" class="text-blue-600 hover:underline">Try again</a>
        </div>
      </body>
      </html>
    `);
  }

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

// Serve signup page
app.get("/signup", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "signup.html"));
});

// Handle signup
app.post("/signup", (req, res) => {
  const { username, password } = req.body;
  let users = getUsers();

  if (users.find((u) => u.username === username)) {
    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <link href="/styles.css" rel="stylesheet">
        <script src="https://cdn.tailwindcss.com"></script>
      </head>
      <body class="bg-gradient-to-br from-blue-200 to-purple-300 flex items-center justify-center h-screen">
        <div class="bg-white p-6 rounded-lg shadow-lg">
          <h2 class="text-red-600">Username already exists.</h2>
          <a href="/signup" class="text-blue-600 hover:underline">Try again</a>
        </div>
      </body>
      </html>
    `);
  }

  const id = uuid();
  users.push({ id, username, password }); // Use bcrypt in production
  saveUsers(users);
  res.redirect("/login");
});

// Serve dashboard page
app.get("/dashboard", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// API to get user tasks
app.get("/api/tasks", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  let tasks = getTasks();
  let userTasks = tasks.filter((t) => t.userid === req.session.userId);
  res.json(userTasks);
});

// Add task
app.post("/add", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }

  const { title, description } = req.body;
  let tasks = getTasks();
  const id = uuid();
  tasks.push({
    id,
    userid: req.session.userId,
    title,
    description,
    status: "pending",
  });
  saveTasks(tasks);
  res.redirect("/dashboard");
});

// Complete task
app.post("/complete/:id", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }

  let tasks = getTasks();
  const task = tasks.find(
    (t) => t.id === req.params.id && t.userid === req.session.userId
  );
  if (task) {
    task.status = "completed";
    saveTasks(tasks);
  }
  res.redirect("/dashboard");
});

// Delete task
app.post("/delete/:id", (req, res) => {
  if (!req.session.userId) {
    return res.redirect("/login");
  }

  let tasks = getTasks();
  tasks = tasks.filter(
    (t) => t.id !== req.params.id || t.userid !== req.session.userId
  );
  saveTasks(tasks);
  res.redirect("/dashboard");
});

// Logout
app.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/login");
});

// Root redirect
app.get("/", (req, res) => {
  res.redirect("/login");
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
