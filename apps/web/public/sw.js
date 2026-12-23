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

// Take charge of tabs that were open before this worker, so a tap can steer them (review F10).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Tapping it opens Home, in a LearningTo tab already open where there is one. A tab this worker doesn't control
// can't be steered, so it is focused and Home opens in a new tab instead.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (tabs) => {
      const open = tabs.find((t) => new URL(t.url).origin === self.location.origin);
      if (open) {
        try {
          const moved = await open.navigate("/");
          return (moved ?? open).focus();
        } catch {
          return self.clients.openWindow("/");
        }
      }
      return self.clients.openWindow("/");
    }),
  );
});
