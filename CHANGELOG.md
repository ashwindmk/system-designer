# Changelog

A version is the date of its release, as yyyy.mm.dd, and holds everything finished since the one before.
In `package.json` the month and day have no leading zero, because npm does not allow one.

## 2027.01.01

- API Gateway, Worker and Search Index components
- The tools are always shown as icons with their names; the list view and its button are gone

## 2026.12.31

- Texts are written as markdown: headings, bold, italic, strikethrough, code and lists, over several lines
- Markdown headings replace the list of text styles; the texts of existing diagrams look as before
- Enter starts a new line while a text is edited; Ctrl/Cmd + Enter or a click elsewhere saves
- CDN, Proxy and Reverse Proxy components
- CDN and Claude in the icon picker
- The list on the left has four groups: requirements and text, shapes, components, and code and data
- A search field above it finds tools by name or related word, such as "db" or "redis"; Enter adds the first one
- It can be shown as icons in two columns, and fits more tools as a list

## 2026.12.29

- A text can be regular or one of five headings, and aligned left, centre or right
- The box of a text grows to show all of it
- Quick clicks on the buttons above a shape no longer start editing its label
- Mermaid blocks have the colours of the app and follow its light and dark theme

## 1.1.0

- Mermaid block: a diagram written as text, with a live preview, that can be moved, connected and exported like an image
- The version is shown below the list of shapes

## 1.0.0

- Editor with common system shapes, attached arrows, boundaries, labels, undo and keyboard shortcuts
- Arrows are straight, and those between the same two shapes run side by side
- Boundaries move alone until attached to the shapes inside them, with a button at their top right
- Boundaries can be placed inside each other, and an attached one carries everything inside it
- Boundaries are renamed at their title
- Arrows without text show an "Add text" spot when hovered or selected
- Guides snap a dragged shape to the edges and centres of others; Alt/Option places it freely
- Icon shape, chosen from a searchable set of almost 200 icons, including AWS, Azure, Redis and Kafka logos, with optional text
- Table shape for database tables, with column types and keys
- Format shape for payloads in JSON, HTML, Protobuf or GraphQL: valid JSON is tidied, anything else is kept as typed
- Code shape for samples in seven languages
- Format and Code shapes are coloured by their language, on the canvas, in exports and while editing
- Requirements shape: a numbered list whose items can be ticked on the canvas
- Plain shape that can be a box, round or cloud, and the same choice for boundaries, made above the selected shape or in the toolbar
- Lines that can be drawn anywhere and stick to shapes, with optional arrowheads and text
- Distributed Cache and Distributed Database shapes
- Image shape for PNG, JPG, WebP and SVG files, which are redrawn so that nothing else in the file is kept
- The list of shapes has a new order, starting with requirements
- Backup files may be up to 100 MB
- Icon for the app, shown in the browser tab and on home screens
- Online version on GitHub Pages, published after every change that passes all checks
- Licences of all bundled libraries are published with the app, in `licenses.txt`
- A tab running an older version asks for a reload instead of opening a newer diagram
- Several diagrams, saved automatically in the browser, with protection against overwriting from another tab
- Export to PNG, SVG and PDF
- Backup files that can be opened again
- Light and dark themes
