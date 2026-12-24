// A dropped download on a shaky connection should not cost the visitor a whole scene, so each gets three tries.
export async function persist(load) {
  for (let attempt = 1; ; attempt++) {
    try { return await load(); } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
  }
}

export const loadBuffer = url => persist(async () => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
});
