# Jiaxuan Gong — HCI research and interaction design

Source for [gongjiaxuan.github.io](https://gongjiaxuan.github.io/), my research and design portfolio. The site connects empirical HCI research, interaction design and working prototypes.

## Explore

- [Research and selected work](https://gongjiaxuan.github.io/)
- [Publications and current manuscripts](https://gongjiaxuan.github.io/publications.html)
- [All projects](https://gongjiaxuan.github.io/work.html)
- [About and CV](https://gongjiaxuan.github.io/about.html)

### Human–AI communication prototypes

| Project | Focus | Experience and source |
|---|---|---|
| [PhraseTray](https://gongjiaxuan.github.io/projects/phrasetray.html) | Personal storytelling for adults with aphasia: selecting material, revising wording and controlling what a listener sees. | [Preset example](https://gongjiaxuan.github.io/prototypes/phrasetray/?example=booth) · [Source and running guide](https://github.com/gongjiaxuan/phrasetray) |
| [Clarify](https://gongjiaxuan.github.io/projects/clarify.html) | Goal-first wording support, private revision and deliberate sharing for autistic adults and their chosen communication partners. | [Browser example](https://gongjiaxuan.github.io/prototypes/clarify/) · [Desktop source and running guide](https://github.com/gongjiaxuan/clarify) |

The examples use constructed demonstration material and prepared responses. The project pages explain the current implementation, my contribution, and questions for future work with intended users. Live AI capabilities and their configuration are documented in the individual source repositories.

## Preview locally

This is a static GitHub Pages site. With Python 3 installed, run from the repository root:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/`. There is no build or package installation step for the portfolio. Microphone access in a prototype requires localhost or HTTPS and browser permission.

## Site structure

| Location | Content |
|---|---|
| `index.html` | Research overview and selected interactive work |
| `about.html` | Background, skills and education |
| `publications.html`, `publications.bib` | Published work and current manuscripts |
| `work.html` | Project catalogue |
| `projects/` | Individual design and research case studies |
| `prototypes/` | Public interaction examples |
| `images/`, `videos/` | Interface captures, demonstration recordings and other project media |
| `cv/` | Public CV |

GitHub Pages serves the root of `main`. Prototype development is maintained in the linked PhraseTray and Clarify repositories; the public examples here are their portfolio-facing copies. Preserve publication status, authorship, media attribution and the distinction between implementation evidence and participant findings when updating project content.

## Media and attribution

Interface screenshots show the running prototypes with constructed example content. Captions identify fictional conversations, simulated suggestions and generated illustrations where relevant. Third-party foundations and asset licences are documented with the relevant project; publication links retain the original author records.
