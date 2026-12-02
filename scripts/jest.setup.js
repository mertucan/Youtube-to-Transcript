// Unit tests run without native modules: AsyncStorage is replaced by its in-memory mock.
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
