// LearningTo reminders (design-system "Bringing learners back", 2026-12-23).
// A push carries nothing, so these fixed words are all a reminder ever says: no skill, concept or name.
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("LearningTo", {
      body: "A check is ready in your garden.",
      icon: "/icon.svg",
      tag: "learningto-check",
      renotify: false,
    }),
  );
});

// Tapping it opens Home, in a LearningTo tab already open where there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const open = tabs.find((t) => new URL(t.url).origin === self.location.origin);
      if (open) return open.navigate("/").then((t) => (t ?? open).focus());
      return self.clients.openWindow("/");
    }),
  );
});
