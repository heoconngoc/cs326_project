import { jest, beforeEach, test, expect, describe } from "@jest/globals";

const mockInsertLostItem = jest.fn();
const mockFindAllLostItems = jest.fn();
const mockFindLostItemById = jest.fn();
const mockUpdateLostItemById = jest.fn();
const mockRemoveLostItemById = jest.fn();

jest.unstable_mockModule("../repositories/lostItemsRepository.js", () => ({
  insertLostItem: mockInsertLostItem,
  findAllLostItems: mockFindAllLostItems,
  findLostItemById: mockFindLostItemById,
  updateLostItemById: mockUpdateLostItemById,
  removeLostItemById: mockRemoveLostItemById,
}));

const {
  createLostItem,
  getAllLostItems,
  getLostItemById,
  updateLostItem,
  deleteLostItem,
} = await import("../services/lostItemsService.js");

const input = {
  title: "Lost Badminton Racket",
  description: "Badminton Racket",
  category: "Sport",
  location: "UMass Library",
  dateLost: "2026-10-12",
};

const currentUser = {
  id: "012345678",
  email: "dat@example.com",
  role: "user",
};

beforeEach(() => {
  jest.resetAllMocks();

  mockInsertLostItem.mockImplementation(async (data) => ({
    _id: "fake",
    ...data,
  }));

  mockFindAllLostItems.mockResolvedValue([]);
  mockFindLostItemById.mockResolvedValue(null);
  mockUpdateLostItemById.mockResolvedValue(null);
  mockRemoveLostItemById.mockResolvedValue(null);
});

describe("Input validation", () => {
  test.each([
    ["null", null],
    ["undefined", undefined],
    ["string", "invalid"],
    ["number", 123],
    ["array", []],
    ["boolean", true],
  ])("rejects %s input", async (_, wrongInput) => {
    const result = await createLostItem(wrongInput, currentUser);

    expect(result).toEqual({
      ok: false,
      error: "Invalid item data",
    });
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });
});

describe("Required fields", () => {
  const fields = ["title", "description", "category", "location"];

  test.each(fields)("rejects missing %s", async (field) => {
    const wrongInput = { ...input };
    delete wrongInput[field];

    const result = await createLostItem(wrongInput, currentUser);

    expect(result).toEqual({
      ok: false,
      error: `${field} is required`,
    });
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test.each(fields)("rejects empty %s", async (field) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "",
      },
      currentUser,
    );

    expect(result.error).toBe(`${field} is required`);
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test.each(fields)("rejects whitespace-only %s", async (field) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "   ",
      },
      currentUser,
    );

    expect(result.error).toBe(`${field} is required`);
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test.each(fields)("rejects non-string %s", async (field) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: 123,
      },
      currentUser,
    );

    expect(result.error).toBe(`${field} is required`);
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });
});

describe("Required field length limits", () => {
  const limits = [
    ["title", 3, 100],
    ["description", 1, 1000],
    ["category", 1, 50],
    ["location", 1, 150],
  ];

  test.each(limits.filter(([, min]) => min > 1))(
    "rejects %s below minimum length",
    async (field, min, max) => {
      const result = await createLostItem(
        {
          ...input,
          [field]: "a".repeat(min - 1),
        },
        currentUser,
      );

      expect(result.error).toBe(
        `${field} must be between ${min} and ${max} characters`,
      );
      expect(mockInsertLostItem).not.toHaveBeenCalled();
    },
  );

  test.each(limits)(
    "rejects %s above maximum length",
    async (field, min, max) => {
      const result = await createLostItem(
        {
          ...input,
          [field]: "a".repeat(max + 1),
        },
        currentUser,
      );

      expect(result.error).toBe(
        `${field} must be between ${min} and ${max} characters`,
      );
      expect(mockInsertLostItem).not.toHaveBeenCalled();
    },
  );

  test.each(limits)("accepts %s at minimum length", async (field, min) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "a".repeat(min),
      },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledTimes(1);
  });

  test.each(limits)("accepts %s at maximum length", async (field, min, max) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "a".repeat(max),
      },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledTimes(1);
  });
});

describe("Date validation", () => {
  test.each([
    ["missing", undefined],
    ["null", null],
    ["number", 123],
    ["empty", ""],
    ["wrong format", "10/12/2026"],
    ["missing zero padding", "2026-1-2"],
    ["invalid month", "2026-13-01"],
    ["invalid day", "2026-02-30"],
    ["non-leap February 29", "2025-02-29"],
    ["extra time component", "2026-10-12T00:00:00Z"],
  ])("rejects %s date", async (_, dateLost) => {
    const result = await createLostItem(
      {
        ...input,
        dateLost,
      },
      currentUser,
    );

    expect(result).toEqual({
      ok: false,
      error: "dateLost must be a valid date in YYYY-MM-DD format",
    });
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test("rejects a future date", async () => {
    const future = new Date();
    future.setUTCDate(future.getUTCDate() + 2);

    const result = await createLostItem(
      {
        ...input,
        dateLost: future.toISOString().slice(0, 10),
      },
      currentUser,
    );

    expect(result.error).toBe("dateLost cannot be in the future");
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test("accepts a valid leap day", async () => {
    const result = await createLostItem(
      {
        ...input,
        dateLost: "2024-02-29",
      },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledWith(
      expect.objectContaining({
        dateLost: new Date("2024-02-29T00:00:00.000Z"),
      }),
    );
  });
});

describe("Optional fields", () => {
  const limits = [
    ["color", 50],
    ["brand", 80],
    ["contactInfo", 150],
  ];

  test.each(limits)("defaults omitted %s to empty string", async (field) => {
    const result = await createLostItem(input, currentUser);

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledWith(
      expect.objectContaining({ [field]: "" }),
    );
  });

  test.each(limits)("rejects non-string %s", async (field) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: 123,
      },
      currentUser,
    );

    expect(result.error).toBe(`${field} must be a string`);
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test.each(limits)("rejects %s above maximum length", async (field, max) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "a".repeat(max + 1),
      },
      currentUser,
    );

    expect(result.error).toBe(`${field} must be at most ${max} characters`);
    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test.each(limits)("accepts %s at maximum length", async (field, max) => {
    const result = await createLostItem(
      {
        ...input,
        [field]: "a".repeat(max),
      },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledTimes(1);
  });
});

describe("Service behavior", () => {
  test("trims required and optional strings", async () => {
    const result = await createLostItem(
      {
        ...input,
        title: "  Lost Racket  ",
        color: "  Black  ",
      },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockInsertLostItem).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Lost Racket",
        color: "Black",
      }),
    );
  });

  test("ignores client-supplied server fields", async () => {
    await createLostItem(
      {
        ...input,
        _id: "malicious-id",
        status: "closed",
        createdAt: "2020-01-01",
        updatedAt: "2020-01-01",
      },
      currentUser,
    );

    const savedData = mockInsertLostItem.mock.calls[0][0];

    expect(savedData).not.toHaveProperty("_id");
    expect(savedData).not.toHaveProperty("status");
    expect(savedData).not.toHaveProperty("createdAt");
    expect(savedData).not.toHaveProperty("updatedAt");
  });

  test("returns the saved item from repository", async () => {
    const savedItem = { _id: "saved-123", title: "Saved item" };
    mockInsertLostItem.mockResolvedValue(savedItem);

    const result = await createLostItem(input, currentUser);

    expect(result).toEqual({
      ok: true,
      value: savedItem,
    });
    expect(mockInsertLostItem).toHaveBeenCalledTimes(1);
  });

  test("propagates unexpected repository errors", async () => {
    mockInsertLostItem.mockRejectedValue(new Error("Database unavailable"));

    await expect(createLostItem(input, currentUser)).rejects.toThrow(
      "Database unavailable",
    );
  });

  test("returns an empty list", async () => {
    mockFindAllLostItems.mockResolvedValue([]);

    const result = await getAllLostItems();

    expect(result).toEqual([]);
    expect(mockFindAllLostItems).toHaveBeenCalledTimes(1);
  });

  test("returns items from repository", async () => {
    const items = [
      { _id: "1", title: "Item 1" },
      { _id: "2", title: "Item 2" },
    ];

    mockFindAllLostItems.mockResolvedValue(items);

    const result = await getAllLostItems();

    expect(result).toEqual(items);
    expect(mockFindAllLostItems).toHaveBeenCalledTimes(1);
  });

  test("propagates listing errors", async () => {
    mockFindAllLostItems.mockRejectedValue(new Error("Database unavailable"));

    await expect(getAllLostItems()).rejects.toThrow("Database unavailable");
  });

  test("rejects unauthenticated creation", async () => {
    const result = await createLostItem(input);

    expect(result).toEqual({
      ok: false,
      error: "Authentication required",
    });

    expect(mockInsertLostItem).not.toHaveBeenCalled();
  });

  test("uses authenticatied user as owner", async () => {
    await createLostItem({ ...input, owner: "012345678" }, currentUser);

    expect(mockInsertLostItem).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: currentUser.id,
      }),
    );
  });
});

const validId = "507f1f77bcf86cd799439011";

const existingItem = {
  _id: validId,
  owner: currentUser.id,
  ...input,
  dateLost: new Date("2026-10-12T00:00:00.000Z"),
  color: "Black",
  brand: "Yonex",
  contactInfo: "private@example.com",
  status: "open",
};

describe("Get by ID", () => {
  test("rejects invalid ID", async () => {
    const result = await getLostItemById("invalid");

    expect(result.error).toBe("Invalid item ID");
    expect(mockFindLostItemById).not.toHaveBeenCalled();
  });

  test("returns not found", async () => {
    const result = await getLostItemById(validId);

    expect(result.error).toBe("Item not found");
  });

  test("returns existing item", async () => {
    mockFindLostItemById.mockResolvedValue(existingItem);

    const result = await getLostItemById(validId);

    expect(result).toEqual({
      ok: true,
      value: existingItem,
    });
    expect(mockFindLostItemById).toHaveBeenCalledWith(validId);
  });

  test("propagates repository errors", async () => {
    mockFindLostItemById.mockRejectedValue(new Error("Database unavailable"));

    await expect(getLostItemById(validId)).rejects.toThrow(
      "Database unavailable",
    );
  });
});

describe("Update by ID", () => {
  beforeEach(() => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockUpdateLostItemById.mockResolvedValue(existingItem);
  });

  test("rejects invalid ID", async () => {
    const result = await updateLostItem(
      "invalid",
      {
        location: "Library",
      },
      currentUser,
    );

    expect(result.error).toBe("Invalid item ID");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test.each([null, [], "invalid", 123])(
    "rejects invalid update data: %p",
    async (updates) => {
      const result = await updateLostItem(validId, updates, currentUser);

      expect(result.error).toBe("Invalid update data");
      expect(mockUpdateLostItemById).not.toHaveBeenCalled();
    },
  );

  test("rejects empty updates", async () => {
    const result = await updateLostItem(validId, {}, currentUser);

    expect(result.error).toBe("Invalid update fields");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test.each(["_id", "status", "createdAt"])(
    "rejects protected field %s",
    async (field) => {
      const result = await updateLostItem(
        validId,
        {
          [field]: "malicious",
        },
        currentUser,
      );

      expect(result.error).toBe("Invalid update fields");
      expect(mockUpdateLostItemById).not.toHaveBeenCalled();
    },
  );

  test("returns not found", async () => {
    mockFindLostItemById.mockResolvedValue(null);

    const result = await updateLostItem(
      validId,
      {
        location: "Library",
      },
      currentUser,
    );

    expect(result.error).toBe("Item not found");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test.each([
    [{ title: "" }, "title is required"],
    [{ title: "ab" }, "title must be between 3 and 100 characters"],
    [{ color: 123 }, "color must be a string"],
    [
      { dateLost: "invalid" },
      "dateLost must be a valid date in YYYY-MM-DD format",
    ],
  ])("rejects invalid field values", async (updates, error) => {
    const result = await updateLostItem(validId, updates, currentUser);

    expect(result.error).toBe(error);
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("updates only supplied fields", async () => {
    const updated = {
      ...existingItem,
      location: "Student Union",
    };

    mockUpdateLostItemById.mockResolvedValue(updated);

    const result = await updateLostItem(
      validId,
      {
        location: "  Student Union  ",
      },
      currentUser,
    );

    expect(result).toEqual({
      ok: true,
      value: updated,
    });

    (expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      location: "Student Union",
    }),
      currentUser);
  });

  test("handles item deleted during update", async () => {
    mockUpdateLostItemById.mockResolvedValue(null);

    const result = await updateLostItem(
      validId,
      {
        location: "Library",
      },
      currentUser,
    );

    expect(result.error).toBe("Item not found");
  });

  test("propagates repository errors", async () => {
    mockUpdateLostItemById.mockRejectedValue(new Error("Database unavailable"));

    await expect(
      updateLostItem(validId, { location: "Library" }, currentUser),
    ).rejects.toThrow("Database unavailable");
  });

  test("rejects future date update", async () => {
    const future = new Date();
    future.setUTCDate(future.getUTCDate() + 2);

    const result = await updateLostItem(
      validId,
      {
        dateLost: future.toISOString().slice(0, 10),
      },
      currentUser,
    );

    expect(result.error).toBe("dateLost cannot be in the future");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });
});

describe("Edit contact info", () => {
  const otherUser = {
    id: "999999999",
    email: "other@example.com",
    role: "user",
  };
  const adminUser = {
    id: "111111111",
    email: "admin@example.com",
    role: "admin",
  };

  beforeEach(() => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockUpdateLostItemById.mockResolvedValue(existingItem);
  });

  test("the owner can change the contact info, and it is trimmed", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "  new@umass.edu  " },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "new@umass.edu",
    });
  });

  test("the owner can clear the contact info with an empty string", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "" },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "",
    });
  });

  test("an update that does not mention contactInfo leaves it alone", async () => {
    await updateLostItem(validId, { location: "Library" }, currentUser);

    const changes = mockUpdateLostItemById.mock.calls[0][1];

    expect(changes).toEqual({ location: "Library" });
    expect(changes).not.toHaveProperty("contactInfo");
  });

  test("contact info and another field can be changed together", async () => {
    await updateLostItem(
      validId,
      { contactInfo: "new@umass.edu", location: "Library" },
      currentUser,
    );

    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "new@umass.edu",
      location: "Library",
    });
  });

  test("accepts contact info at the 150 character limit", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "a".repeat(150) },
      currentUser,
    );

    expect(result.ok).toBe(true);
  });

  test("rejects contact info above 150 characters and saves nothing", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "a".repeat(151) },
      currentUser,
    );

    expect(result.error).toBe("contactInfo must be at most 150 characters");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("rejects contact info that is not a string", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: 12345 },
      currentUser,
    );

    expect(result.error).toBe("contactInfo must be a string");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("a non-owner cannot change the contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "attacker@example.com" },
      otherUser,
    );

    expect(result.error).toBe("Forbidden");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("an admin can change someone else's contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "help@umass.edu" },
      adminUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "help@umass.edu",
    });
  });

  test("a logged-out caller cannot change the contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "x@umass.edu" },
      null,
    );

    expect(result.error).toBe("Authentication required");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });
});

describe("Edit contact info", () => {
  const otherUser = {
    id: "999999999",
    email: "other@example.com",
    role: "user",
  };
  const adminUser = {
    id: "111111111",
    email: "admin@example.com",
    role: "admin",
  };

  beforeEach(() => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockUpdateLostItemById.mockResolvedValue(existingItem);
  });

  test("the owner can change the contact info, and it is trimmed", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "  new@umass.edu  " },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "new@umass.edu",
    });
  });

  test("the owner can clear the contact info with an empty string", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "" },
      currentUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "",
    });
  });

  test("an update that does not mention contactInfo leaves it alone", async () => {
    await updateLostItem(validId, { location: "Library" }, currentUser);

    const changes = mockUpdateLostItemById.mock.calls[0][1];

    expect(changes).toEqual({ location: "Library" });
    expect(changes).not.toHaveProperty("contactInfo");
  });

  test("contact info and another field can be changed together", async () => {
    await updateLostItem(
      validId,
      { contactInfo: "new@umass.edu", location: "Library" },
      currentUser,
    );

    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "new@umass.edu",
      location: "Library",
    });
  });

  test("accepts contact info at the 150 character limit", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "a".repeat(150) },
      currentUser,
    );

    expect(result.ok).toBe(true);
  });

  test("rejects contact info above 150 characters and saves nothing", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "a".repeat(151) },
      currentUser,
    );

    expect(result.error).toBe("contactInfo must be at most 150 characters");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("rejects contact info that is not a string", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: 12345 },
      currentUser,
    );

    expect(result.error).toBe("contactInfo must be a string");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("a non-owner cannot change the contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "attacker@example.com" },
      otherUser,
    );

    expect(result.error).toBe("Forbidden");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("an admin can change someone else's contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "help@umass.edu" },
      adminUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalledWith(validId, {
      contactInfo: "help@umass.edu",
    });
  });

  test("a logged-out caller cannot change the contact info", async () => {
    const result = await updateLostItem(
      validId,
      { contactInfo: "x@umass.edu" },
      null,
    );

    expect(result.error).toBe("Authentication required");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });
});

describe("Delete by ID", () => {
  test("rejects invalid ID", async () => {
    const result = await deleteLostItem("invalid", currentUser);

    expect(result.error).toBe("Invalid item ID");
    expect(mockRemoveLostItemById).not.toHaveBeenCalled();
  });

  test("returns not found", async () => {
    const result = await deleteLostItem(validId, currentUser);

    expect(result.error).toBe("Item not found");
  });

  test("deletes an existing item", async () => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockRemoveLostItemById.mockResolvedValue(existingItem);

    const result = await deleteLostItem(validId, currentUser);

    expect(result).toEqual({
      ok: true,
      value: existingItem,
    });

    expect(mockRemoveLostItemById).toHaveBeenCalledWith(validId);
  });

  test("propagates repository errors", async () => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockRemoveLostItemById.mockRejectedValue(new Error("Database unavailable"));

    await expect(deleteLostItem(validId, currentUser)).rejects.toThrow(
      "Database unavailable",
    );
  });
});

describe("Authorization", () => {
  const otherUser = {
    id: "0987654321",
    role: "user",
  };

  const adminUser = {
    id: "6868686868",
    role: "admin",
  };

  beforeEach(() => {
    mockFindLostItemById.mockResolvedValue(existingItem);
    mockUpdateLostItemById.mockResolvedValue(existingItem);
    mockRemoveLostItemById.mockResolvedValue(existingItem);
  });

  test("normal user cannot update an item not belongs to them", async () => {
    const result = await updateLostItem(
      validId,
      { location: "Library" },
      otherUser,
    );

    expect(result).toEqual({
      ok: false,
      error: "Forbidden",
    });

    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("normal user cannot delete an item not belongs to them", async () => {
    const result = await deleteLostItem(validId, otherUser);

    expect(result).toEqual({
      ok: false,
      error: "Forbidden",
    });

    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("admin can update an item not belongs to them", async () => {
    const result = await updateLostItem(
      validId,
      { location: "Library" },
      adminUser,
    );

    expect(result.ok).toBe(true);
    expect(mockUpdateLostItemById).toHaveBeenCalled();
  });

  test("admin can delete an item not belongs to them", async () => {
    const result = await deleteLostItem(validId, adminUser);

    expect(result.ok).toBe(true);
    expect(mockRemoveLostItemById).toHaveBeenCalledWith(validId);
  });

  test("guest cannot update an item", async () => {
    const result = await updateLostItem(validId, { location: "Library" });

    expect(result.error).toBe("Authentication required");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("guest cannot delete an item", async () => {
    const result = await deleteLostItem(validId);

    expect(result.error).toBe("Authentication required");
    expect(mockRemoveLostItemById).not.toHaveBeenCalled();
  });

  test("normal user cannot modify legacy item without owner", async () => {
    mockFindLostItemById.mockResolvedValue({
      ...existingItem,
      owner: undefined,
    });

    const result = await updateLostItem(
      validId,
      { location: "Library" },
      currentUser,
    );

    expect(result.error).toBe("Forbidden");
    expect(mockUpdateLostItemById).not.toHaveBeenCalled();
  });

  test("admin can delete legacy item without owner", async () => {
    mockFindLostItemById.mockResolvedValue({
      ...existingItem,
      owner: undefined,
    });

    const result = await deleteLostItem(validId, adminUser);

    expect(result.ok).toBe(true);
  });
});
