// Which way the site slides when another of its pages opens (see "Changing pages" in site.css).
// Load it in <head> without defer: the browser asks before it draws the page for the first time.
addEventListener("pagereveal", (e) => {
  if (!e.viewTransition) return;
  const from = window.navigation?.activation?.from?.url || document.referrer;
  // Places from left to right: home, the guides, changelog, support, privacy
  const place = (url) => {
    const name = url.match(/\/([\w-]+)(\.html)?([?#].*)?$/)?.[1];
    return ["youtube-on-android-auto", "app-not-showing", "install-play", "live-tv", "fermata-auto-alternative", "changelog", "support", "privacy"].indexOf(name);
  };
  const step = place(location.href) - place(from);
  if (step) e.viewTransition.types.add(step > 0 ? "forward" : "back");
  else e.viewTransition.skipTransition(); // same page in the other language
});

