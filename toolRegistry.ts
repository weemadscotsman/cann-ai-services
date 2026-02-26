export const toolRegistry: Record<string, (payload:any)=>Promise<any>> = {
  'shell.exec': async ({ cmd }) => {
    return { ok: true, note: 'stubbed shell', cmd };
  },
  'blender.run': async (payload) => {
    return { ok: true, note: 'blender hook stub', payload };
  },
  'ue5.run': async (payload) => {
    return { ok: true, note: 'ue5 hook stub', payload };
  }
};