export async function audioRequest<T>(request: (body: object) => Promise<T>, body: object, timeout = 90000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request(body),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("A consulta deste áudio demorou demais. Tente novamente.")), timeout); }),
    ]);
  } finally { if (timer) clearTimeout(timer); }
}