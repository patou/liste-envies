import type { WishItem } from "../../../models/WishItem";

// Toute identité, description ou ressource de démonstration ici est fictive.
export const DEMO_WISHES: WishItem[] = [
    {
      id: 4785074604081152,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: {
        email: "participant-1@example.test",
        name: "Alex Démo"
      },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Atelier de poterie",
      description:
        '<p><b style="background-color: rgb(255, 255, 0);"><span style="font-size: 24px;">Idée de cadeau</span></b></p>',
      price: "300",
      pictures: null,
      date: 1481903962296,
      urls: [],
      userTake: [],
      given: false,
      userGiven: false,
      allreadyGiven: true,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: null,
      rating: 5
    },
    {
      id: 5066549580791808,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: {
        email: "participant-1@example.test",
        name: "Alex Démo"
      },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Jeu de société",
      description: null,
      price: "3000",
      pictures: [
        "/assets/images/undraw_gift_card_6ekc.png"
      ],
      date: 1481904454372,
      urls: [],
      userTake: [{ name: "Camille Démo", email: "participant-2@example.test" }],
      given: true,
      userGiven: true,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: null,
      rating: 4
    },
    {
      id: 5144752345317376,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: { email: "participant-1@example.test", name: "Alex Démo" },
      suggest: true,
      deleted: false,
      archived: false,
      label: "Jeu de société",
      description: null,
      price: "3000",
      pictures: [
        "/assets/images/undraw_gift_card_6ekc.png"
      ],
      date: 1481904454372,
      urls: [],
      userTake: [],
      given: false,
      userGiven: true,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: null,
      rating: 4
    },
    {
      id: 5348024557502464,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: {
        email: "participant-1@example.test",
        name: "Alex Démo"
      },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Lampe de bureau",
      description: null,
      price: "1500",
      pictures: [
        "/assets/images/undraw_gift_card_6ekc.png"
      ],
      date: 1481904336625,
      urls: [],
      userTake: [],
      given: false,
      userGiven: false,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: [
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        }
      ],
      rating: 5
    },
    {
      id: 5707702298738688,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: { email: "participant-1@example.test", name: "Alex Démo" },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Bouquet de saison",
      description: null,
      price: "30",
      pictures: [
        "/assets/images/undraw_gift_card_6ekc.png"
      ],
      date: 1481903650425,
      urls: null,
      userTake: [],
      given: false,
      userGiven: false,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: null,
      rating: 3
    },
    {
      id: 5910974510923776,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: {
        email: "participant-1@example.test",
        name: "Alex Démo"
      },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Livre de cuisine",
      description: null,
      price: "60",
      pictures: [
        "/assets/images/undraw_gift_card_6ekc.png"
      ],
      date: 1481904657207,
      urls: [
        {
          url: "https://boutique.example.test/produit-demo",
          name: null
        }
      ],
      userTake: [],
      given: false,
      userGiven: false,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: [
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        },
        {
          date: "000000000000",
          text: "Commentaire",
          from: { name: "Sacha Démo", email: "participant-3@example.test" }
        }
      ],
      rating: 2
    },
    {
      id: 6270652252160000,
      listId: "cadeaux-noel",
      listTitle: null,
      owner: { email: "participant-1@example.test", name: "Alex Démo" },
      suggest: false,
      deleted: false,
      archived: false,
      label: "Sac de voyage",
      description: null,
      price: "10",
      pictures: ["/assets/images/undraw_gift_card_6ekc.png"],
      date: 1481903786585,
      urls: [],
      userTake: [{ name: "Camille Démo", email: "participant-2@example.test" }],
      given: true,
      userGiven: true,
      allreadyGiven: false,
      canEdit: false,
      canParticipate: true,
      canSuggest: true,
      comments: null,
      rating: 4
    }
  ];
