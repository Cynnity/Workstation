/** Text as a trip file holds it: on one line, without the bold marks the importer removes. */
export const fileText = (text: string) => text.replace(/\*\*|__/g, "").replace(/\s+/g, " ").trim();

/** The same for one field of a line, where "|" separates the fields. */
export const fileField = (text: string) => fileText(text).replace(/\|/g, "/");
