// Functions of Chrome that the type checker does not know.
declare function showDirectoryPicker(options?: object): Promise<FileSystemDirectoryHandle>;
declare const FileSystemObserver: new (seen: (list: object[]) => void) => { observe(handle: object, options?: object): Promise<void>; disconnect(): void };
