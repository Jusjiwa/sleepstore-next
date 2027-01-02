// Inloggen gaat met een code: registreren en wachtwoorden bestaan niet meer. Een oude link gaat naar Mijn account, zonder wat erachter stond.
export const GET = () => new Response(null, { status: 308, headers: { Location: "/account" } });
