export function provider() {
  return "Ollama";
}

export function modelName() {
  return localStorage.getItem("lifeos.model.Ollama") || "";
}
