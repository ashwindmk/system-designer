# More Tools: Requirements, Plain Shapes, Lines, Code, Images
Status: 2 High-Level Design | in progress

Extends [diagram-editor.md](diagram-editor.md) and [richer-diagrams.md](richer-diagrams.md). Requirement IDs continue from there.

## Requirements

### Problem
A design starts with requirements and often needs a plain box, a loose line, a code sample or a screenshot.
Today those need another tool.

### Functional

**Palette**
- R46: The palette offers exactly these 20 tools, in this order: Requirements, Box, Round, Cloud, Boundary, Line, Text, Icon, Client, Load Balancer, Cache, Service, Database, Queue, Object Storage, External System, Format, Code, Table, Image. This replaces the list in R2.
- R47: Given a window too short for all tools, then the palette scrolls, and every tool is reachable by mouse and keyboard.
- R48: Every new tool can be moved, copied, deleted, undone, saved, backed up and exported like existing shapes. All except Line can also be resized and connected with arrows.

**Requirements**
- R49: Given a Requirements block, then it shows a title and a list in which each item has a number, a checkbox and text. Numbers follow the order of the items. Long text wraps.
- R50: Given a Requirements block, when it is double-clicked, then the title can be edited, and items can be added, edited, reordered, ticked and removed. Escape cancels; Save, Ctrl/Cmd+Enter or clicking away saves the whole edit as one undo step. Items without text are dropped.
- R51: Given a Requirements block on the canvas, when a checkbox is clicked, then only that item is ticked or unticked, as one undo step, without opening the editor or moving the block.
- R52: Given items that no longer fit, then the block grows as in R34.

**Box, Round and Cloud**
- R53: Given a Box, Round or Cloud, then it shows a centred label and no icon. Round is an oval, and a circle when its width equals its height.
- R54: Given an arrow to a Round or Cloud, then it ends at the visible outline, not at the rectangle around it.

**Boundary outline**
- R55: Given a selected boundary, when its outline is changed to Box, Round or Cloud, then only the outline changes; its contents, title and attach button keep working. New boundaries are Box.
- R56: For every outline, a shape is inside a boundary when it lies within the rectangle around that boundary.

**Line**
- R57: Given the Line tool is dropped on the canvas, then a straight line appears there. Dragging either end moves that end; dragging the line itself moves all of it.
- R58: Given a line end is dropped on a shape, then it sticks at that point and follows when the shape is moved or resized. On a boundary it sticks only near the border, so lines can be drawn inside. Lines never stick to text or to other lines. A highlight shows where the end will stick, and holding Alt/Option prevents it.
- R59: Given a stuck end, when it is dragged away, or the whole line is dragged on its own, then it comes loose.
- R60: Given a shape is deleted, then lines stuck to it stay in place, with that end loose.
- R61: Given a selected line, when its style is changed, then it shows as solid or dashed, and with no arrowhead, one or two. New lines are solid without arrowheads.
- R62: Every line has an optional label, which works as in R24.
- R63: Given an attached boundary, when it is moved, then lines that lie entirely inside it move with it.

**Format and Code**
- R64: The Format tool replaces JSON and offers JSON, HTML, Protobuf and GraphQL. The Code tool offers JavaScript, TypeScript, Java, Kotlin, Swift, Go and Python. The choice is made in the editor, can be changed later, and shows on the block. New blocks are JSON and JavaScript.
- R65: Both work as described for JSON in R28, R29 and R34. Only JSON is formatted and checked (R30); everything else is kept exactly as typed.

**Image**
- R66: Given the Image tool is dropped on the canvas, then a dialog asks for a file. Choosing a PNG, JPG, WebP or SVG file places the picture there, with its proportions kept. Closing the dialog adds nothing.
- R67: Given an image, when it is resized, then it keeps its proportions. A label below it is optional and empty at first.
- R68: Given a file that is over 10 MB, of another type or damaged, then the dialog says why and nothing is added.
- R69: Given an accepted file, then it is stored as a new picture at most 2000 px on its longest side. Nothing else from the file is kept, such as location data or scripts in an SVG.

**Existing work**
- R70: Given a diagram or backup from an earlier version, when it is opened, then it looks as before. JSON blocks become Format blocks set to JSON, and boundaries have the Box outline.

### Non-functional
- N1 still holds: 200 nodes and 300 arrows at 50 fps or better while dragging a node.
- N3 still holds: uploaded pictures never leave the browser.
- N4 still holds, including keyboard use of the new editors and of checkboxes through the editor.
- N6: No new runtime dependency.

### Assumptions
- A Requirements block is one block holding many items, not one block per item.
- A new line is placed like any other tool and then adjusted by its ends; there is no separate drawing mode.
- Arrows stay as they are. An arrow is deleted with its shape (R10); a line is not (R60).
- Pictures count towards browser storage; R17 covers a full one.

### Out of scope
Colour highlighting of code, running or checking code, formatting anything but JSON, curved or bent lines,
cropping or editing pictures, animated pictures, dropping or pasting picture files onto the canvas,
nested requirement items, linking requirements to shapes.
