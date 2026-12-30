[Lee esta página en español](README.md)

# Sanalupa · Salud Cerca Santiago

A finder of health professionals and centers in Santiago that shows where each fact comes from.

**[Open Salud Cerca Santiago](https://svn11x.github.io/sanalupa/)**

![The Salud Cerca Santiago page with its search box and the number of professionals and centers.](docs/images/capture-search.en.svg)

## The idea in one minute

You are looking for a psychologist near your home. The facts are spread over several sites and you do not know which ones were checked, or when.

With Salud Cerca you see it together:

1. **🔎 Search.** Type a profession and a district, for example `psicología en Santiago`.
2. **📄 Review.** The page of each result shows the source of each fact and the date it was read.
3. **⚖️ Compare.** Filter by type of visit, budget or health insurance and save favorites.
4. **📞 Contact.** Follow the link to the source or to the booking site, when there is one.

The page does not recommend the best doctor and does not read symptoms. Always confirm the facts before you go. The page itself is in Spanish.

## Words you will find

| Word | What it means |
| --- | --- |
| Source | The site a fact was taken from. |
| Doctoralia | A directory of professionals where patients leave reviews. |
| OpenStreetMap | A map built by its own users. |
| Checked degree | A degree confirmed with whoever has the authority to confirm it. |
| RNPI | The official register in Chile of the people who give health care. |

## Quick start

To use it, just [open the page](https://svn11x.github.io/sanalupa/). To try changes on your computer you need [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org/) 22.12 or later, the program that runs the project. Type this in a terminal, the window where you give orders with text:

```bash
git clone https://github.com/SVN11X/sanalupa
cd sanalupa
npm ci
npm run dev
```

The last line shows a local address, normally `http://localhost:5173/`. Open it in the browser.

## One step further: what happens inside

![The data comes from OpenStreetMap and Doctoralia, is kept in files of the page and your browser searches them.](docs/images/how-it-works.en.svg)

Some programs take data from OpenStreetMap and Doctoralia and keep it as files of the page. Your browser searches those files, so there is no server of its own behind it. Your favorites stay in your browser and the distance is worked out there.

The score that sorts results is given only when the degree is checked. Until then the professional still appears, with that state in view.

## Go deeper

The documents are in Spanish.

| If you want to | Read |
| --- | --- |
| See the commands, tests and publishing | [Reference](docs/reference.md) |
| Know how the score is worked out | [Method](METODOLOGIA.md) |
| Know what it does not do yet | [Limits](LIMITACIONES.md) |
| See the sources and their permissions | [Sources](FUENTES.md) |
| Know how a degree is checked | [Verification](docs/VERIFICACION.md) |

## Contributing

There is no contributing guide. Before you propose a change, run the tests of the [reference](docs/reference.md).

## License

The code uses the [MIT](LICENSE) license, which allows using and changing it. The data has its own terms, described in the [data license](DATA-LICENSE.md).
