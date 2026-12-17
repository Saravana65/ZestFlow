# Menu Navigation (`FloatingMenuButton.tsx`)

- Positioned cleanly above `StickyCartPreview` (dynamic `bottomOffset` based on `hasStickyCart` and `useSafeAreaInsets().bottom`).
- Opens a `BottomSheet` listing active menu sections with filter-aware item counts.
- Selecting a category auto-expands the section if collapsed and invokes `SectionList.scrollToLocation({ sectionIndex, itemIndex: 0, animated: true })` with `onScrollToIndexFailed` safety.
