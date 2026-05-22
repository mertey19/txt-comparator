# TXT Comparator

A WinMerge-style Electron desktop app for comparing two text files side by side.

## Features

- Compare two text files with spaces, tabs, and line endings included.
- Side-by-side diff view with line numbers.
- Character-level highlighting inside changed lines.
- Visible whitespace markers for spaces, tabs, CR, and LF.
- Difference-only mode.
- Previous and next difference navigation.
- Drag-and-drop or file picker support.
- UTF-8, UTF-16, and Windows-1254 text reading support.

## Install

```powershell
npm install
```

## Run In Development

```powershell
npm start
```

## Test

```powershell
npm run check
```

## Generate App Icon

```powershell
npm run icon
```

## Build Desktop Folder

```powershell
npm run dist
```

The unpacked Windows app is written to:

```text
dist\win-unpacked\TXT Comparator.exe
```

## Build Portable EXE

```powershell
npm run dist:portable
```

The portable Windows executable is written to:

```text
dist\TXT Comparator 1.0.0.exe
```
