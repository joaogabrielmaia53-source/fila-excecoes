/** Os dados são lidos em tempo de execução: precisam ir junto para a função na Vercel. */
export default { outputFileTracingIncludes: { "/**": ["./data/**", "./config/**"] } };
