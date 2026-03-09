import { Contact, LinkPrecedence } from "@prisma/client";
import prisma from "../config/database";

interface IdentifyRequest {
  email?: string | null;
  phoneNumber?: string | null;
}

interface IdentifyResponse {
  contact: {
    primaryContatctId: number;
    emails: string[];
    phoneNumbers: string[];
    secondaryContactIds: number[];
  };
}

export async function identify(payload: IdentifyRequest): Promise<IdentifyResponse> {
  const { email, phoneNumber } = payload;

  if (!email && !phoneNumber) {
    throw new Error("At least one of email or phoneNumber must be provided");
  }

  const normalizedEmail = email || null;
  const normalizedPhone = phoneNumber ? String(phoneNumber) : null;

  const matchingContacts = await findMatchingContacts(normalizedEmail, normalizedPhone);

  if (matchingContacts.length === 0) {
    const newContact = await prisma.contact.create({
      data: {
        email: normalizedEmail,
        phoneNumber: normalizedPhone,
        linkPrecedence: LinkPrecedence.primary,
      },
    });
    return formatResponse(newContact, []);
  }

  const primaryIds = new Set<number>();
  for (const contact of matchingContacts) {
    if (contact.linkPrecedence === LinkPrecedence.primary) {
      primaryIds.add(contact.id);
    } else if (contact.linkedId) {
      primaryIds.add(contact.linkedId);
    }
  }

  const primaryContacts = await prisma.contact.findMany({
    where: { id: { in: Array.from(primaryIds) } },
    orderBy: { createdAt: "asc" },
  });

  if (primaryContacts.length === 0) {
    const newContact = await prisma.contact.create({
      data: {
        email: normalizedEmail,
        phoneNumber: normalizedPhone,
        linkPrecedence: LinkPrecedence.primary,
      },
    });
    return formatResponse(newContact, []);
  }

  const truePrimary = primaryContacts[0]!;

  if (primaryContacts.length > 1) {
    const demotedIds = primaryContacts.slice(1).map((c) => c.id);
    await prisma.contact.updateMany({
      where: { id: { in: demotedIds } },
      data: {
        linkedId: truePrimary.id,
        linkPrecedence: LinkPrecedence.secondary,
        updatedAt: new Date(),
      },
    });

    await prisma.contact.updateMany({
      where: {
        linkedId: { in: demotedIds },
        linkPrecedence: LinkPrecedence.secondary,
      },
      data: {
        linkedId: truePrimary.id,
        updatedAt: new Date(),
      },
    });
  }

  const allLinked = await prisma.contact.findMany({
    where: {
      OR: [{ id: truePrimary.id }, { linkedId: truePrimary.id }],
    },
    orderBy: { createdAt: "asc" },
  });

  const needsNewSecondary = shouldCreateSecondary(
    allLinked,
    normalizedEmail,
    normalizedPhone
  );

  if (needsNewSecondary) {
    const newSecondary = await prisma.contact.create({
      data: {
        email: normalizedEmail,
        phoneNumber: normalizedPhone,
        linkedId: truePrimary.id,
        linkPrecedence: LinkPrecedence.secondary,
      },
    });

    const updatedLinked = await prisma.contact.findMany({
      where: {
        OR: [{ id: truePrimary.id }, { linkedId: truePrimary.id }],
      },
      orderBy: { createdAt: "asc" },
    });

    const primary = updatedLinked.find(
      (c) => c.linkPrecedence === LinkPrecedence.primary
    )!;
    const secondaries = updatedLinked.filter(
      (c) => c.linkPrecedence === LinkPrecedence.secondary
    );
    return formatResponse(primary, secondaries);
  }

  const primary = allLinked.find(
    (c) => c.linkPrecedence === LinkPrecedence.primary
  )!;
  const secondaries = allLinked.filter(
    (c) => c.linkPrecedence === LinkPrecedence.secondary
  );
  return formatResponse(primary, secondaries);
}

async function findMatchingContacts(
  email: string | null,
  phoneNumber: string | null
): Promise<Contact[]> {
  const conditions: any[] = [];

  if (email) {
    conditions.push({ email });
  }
  if (phoneNumber) {
    conditions.push({ phoneNumber });
  }

  if (conditions.length === 0) return [];

  return prisma.contact.findMany({
    where: {
      OR: conditions,
      deletedAt: null,
    },
  });
}

function shouldCreateSecondary(
  existingContacts: Contact[],
  email: string | null,
  phoneNumber: string | null
): boolean {
  if (!email && !phoneNumber) return false;

  const existingEmails = new Set(
    existingContacts.map((c) => c.email).filter(Boolean)
  );
  const existingPhones = new Set(
    existingContacts.map((c) => c.phoneNumber).filter(Boolean)
  );

  const emailExists = !email || existingEmails.has(email);
  const phoneExists = !phoneNumber || existingPhones.has(phoneNumber);

  if (emailExists && phoneExists) return false;

  const hasEmailMatch = email ? existingEmails.has(email) : false;
  const hasPhoneMatch = phoneNumber ? existingPhones.has(phoneNumber) : false;

  return hasEmailMatch || hasPhoneMatch;
}

function formatResponse(
  primary: Contact,
  secondaries: Contact[]
): IdentifyResponse {
  const emails: string[] = [];
  const phoneNumbers: string[] = [];
  const secondaryContactIds: number[] = [];

  if (primary.email) emails.push(primary.email);
  if (primary.phoneNumber) phoneNumbers.push(primary.phoneNumber);

  for (const contact of secondaries) {
    secondaryContactIds.push(contact.id);
    if (contact.email && !emails.includes(contact.email)) {
      emails.push(contact.email);
    }
    if (contact.phoneNumber && !phoneNumbers.includes(contact.phoneNumber)) {
      phoneNumbers.push(contact.phoneNumber);
    }
  }

  return {
    contact: {
      primaryContatctId: primary.id,
      emails,
      phoneNumbers,
      secondaryContactIds,
    },
  };
}
