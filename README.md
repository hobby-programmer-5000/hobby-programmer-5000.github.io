# hobby-programmer-5000.github.io

[한국어](README.ko.md)

The landing page of **HobbyProgrammer5000** (a.k.a. MemeMemeMeme, [@meme_n_chaos](https://x.com/meme_n_chaos)):
who I am, what I made, and later a playground of small web tools under `/tools/`.

Live at **https://hobby-programmer-5000.github.io**

## What's here

```
index.html                 the page (identity block, projects, playground)
assets/style.css           styles: light and dark themes, palette from the profile picture
assets/app.js              EN/KO switch, theme switch, repository lists, filter, playground tools
data/repos.json            snapshot of public repositories (refreshed by the workflow)
scripts/fetch-repos.mjs    builds data/repos.json from the GitHub API
.github/workflows/pages.yml  deploys on push and once a day
REFERENCES.md              sites and design docs this was based on
CREDITS.md                 fonts, icons and data used, with their licenses
```

No framework and no build step: the site is plain files.

## Run it locally

```bash
node scripts/fetch-repos.mjs
python -m http.server 8765
```

Then open http://127.0.0.1:8765. Set `GITHUB_TOKEN` first if the API rate limit gets in the way.

## How the repository list stays current

The workflow runs `scripts/fetch-repos.mjs` before every deploy and once a day.
Only repositories made here are listed: forks, private and archived repositories are left out.
If the API call fails, the committed `data/repos.json` is published instead.

## Playground

The Playground section lists the tools from [`/tools/tools.json`](https://hobby-programmer-5000.github.io/tools/tools.json),
published by the separate [tools](https://github.com/hobby-programmer-5000/tools) repository.
If that file cannot be loaded, the section shows a "coming soon" box instead.

## Credits and references

See [CREDITS.md](CREDITS.md) for every font, icon and dataset used, and [REFERENCES.md](REFERENCES.md) for the sites and design guidelines that shaped the page.

## License

The code is under the [MIT License](LICENSE).
The profile picture, nickname and bio text are my identity and are not covered by it.
Fonts, icons and data keep their own licenses, listed in [CREDITS.md](CREDITS.md).
