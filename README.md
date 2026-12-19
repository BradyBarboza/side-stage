# Side Stage

Side Stage lists small live shows in Toronto. Pick a genre to narrow the list, or open a show to see the venue, time, price and ticket status. The listings are fictional. The posters are made with type and colour.

## Preview the site

Run `python3 -m http.server 8000` from this folder and open `http://localhost:8000`. The site uses the included sample listings when no database URL is set.

## Connect Firebase

1. Create a Realtime Database in locked mode.
2. Import `data/side-stage.json` at the root of the new database.
3. Paste `database.rules.json` into the Rules tab and publish it. Visitors can read the show guide. Editing stays in the Firebase console.
4. Put the database URL in `config.js`. Change a show in the Firebase console to see the page update.

## Publish

Push the files to a GitHub repository. In **Settings → Pages**, select **Deploy from a branch**, select **main**, and choose **/ (root)**. Use the published site link for the assignment.

## What to try

- **All shows** fills the grid. **Electronic** has two shows, **Punk** has one, and **Rap** has none.
- **After Hours** has a long title. **Tape Deck** has no poster.
- **Window Seat** is free. **Low End Theory** has no price yet.
- Try the same filters and show details on a phone.

## References

- [Firebase web setup](https://firebase.google.com/docs/web/alt-setup)
- [Firebase Realtime Database listeners](https://firebase.google.com/docs/database/web/read-and-write)
- [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-a-github-pages-site)
