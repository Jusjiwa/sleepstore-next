// Eén bestelling heeft geen eigen pagina meer: alles staat in de lijst. Een oude link gaat daarheen.
export const GET = () => new Response(null, { status: 308, headers: { Location: "/account/bestellingen" } });
