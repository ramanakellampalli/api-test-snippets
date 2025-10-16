// scripts/converter.js
export function toFetch({ url, method }) {
  return `fetch("${url}", { method: "${method}" })
  .then(res => res.json())
  .then(console.log)
  .catch(console.error);`;
}

export function toAxios({ url, method }) {
  return `axios.${method.toLowerCase()}("${url}")
  .then(res => console.log(res.data))
  .catch(console.error);`;
}

export function toPython({ url, method }) {
  return `import requests

response = requests.${method.toLowerCase()}("${url}")
print(response.text)`;
}
