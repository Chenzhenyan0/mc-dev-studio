export {}
declare global {
  interface Window {
    studio: {
      platform: string
      exportFolder(req: unknown): Promise<{ ok:boolean, canceled?:boolean, path?:string, count?:number, error?:string }>
      importOpen(): Promise<{
        ok:boolean, canceled?:boolean, path?:string, error?:string,
        meta?:{ pack_format:number, description:string },
        candidates?:string[], fileCount?:number, recipes?:unknown[], files?:string[]
      }>
      saveAs(req: unknown): Promise<{ ok:boolean, canceled?:boolean, path?:string, count?:number, error?:string }>
    }
  }
}
