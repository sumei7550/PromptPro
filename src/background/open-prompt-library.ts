type PromptLibraryDependencies = {
  openSidePanel: (windowId: number) => Promise<void>
  selectLibrary: () => Promise<void>
}

export async function openPromptLibrary(
  windowId: number,
  dependencies: PromptLibraryDependencies,
): Promise<void> {
  // Opening must be invoked synchronously from the message handler so Chrome
  // still associates it with the user's click. Do not await storage first.
  const openRequest = dependencies.openSidePanel(windowId)
  const selectionRequest = dependencies.selectLibrary()
  await Promise.all([openRequest, selectionRequest])
}
