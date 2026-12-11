import type { WishItem } from "../../../models/WishItem";

export function getDemoWishesForPrivacy(
  wishes: WishItem[],
  privacy: "PRIVATE" | "OPEN" | "PUBLIC",
  user: "OWNER" | "REGISTRER" | "PUBLIC",
  forceAnonymous: boolean
): WishItem[] {
  return wishes.reduce<WishItem[]>(
    (returnWishItems: WishItem[], wish: WishItem, index) => {
      const defaultConfig: WishItem = {};
      let displayItem: boolean = true;

      switch (user) {
        case "OWNER":
          defaultConfig.canParticipate = false;
          defaultConfig.canEdit = true;
          defaultConfig.canSuggest = false;
          defaultConfig.comments = null;
          switch (privacy) {
            case "OPEN":
              defaultConfig.userTake = [];
              defaultConfig.userGiven = false;
              defaultConfig.given = false;
              break;
            case "PRIVATE":
              defaultConfig.userTake = [];
              defaultConfig.userGiven = false;
              defaultConfig.given = false;
              break;
            case "PUBLIC":
              break;
          }

          if (forceAnonymous && wish.userGiven) {
            defaultConfig.userTake = [{ name: "anonymous" }];
            defaultConfig.userGiven = true;
            defaultConfig.given = true;
          }

          if (wish.suggest) {
            displayItem = false;
          }

          break;
        case "REGISTRER":
          defaultConfig.canParticipate = true;
          defaultConfig.canEdit = false;
          switch (privacy) {
            case "OPEN":
              break;
            case "PRIVATE":
              break;
            case "PUBLIC":
              displayItem = false;
              break;
          }
          break;
        case "PUBLIC":
          defaultConfig.canParticipate = false;
          defaultConfig.canEdit = false;
          defaultConfig.comments = null;
          switch (privacy) {
            case "OPEN":
              displayItem = false;
              break;
            case "PRIVATE":
              displayItem = false;
              break;
            case "PUBLIC":
              defaultConfig.userTake = [];
              defaultConfig.userGiven = false;
              defaultConfig.given = false;
              break;
          }
          break;
      }

      const updatedDefault = { ...wish, ...defaultConfig };

      if (displayItem) {
        returnWishItems.push(updatedDefault);
      }
      return returnWishItems;
    },
    []
  );
}
