# What makes it onto the walls of the Met?

The Metropolitan Museum of Art in New York City is one of the biggest and most visited art museums in the world, boasting a collection of more than [1.5 million works of art](https://www.metmuseum.org/about-the-met). Of its vast collection, only 4% of it is on view, [according to the New York Times](https://www.nytimes.com/interactive/2019/03/10/arts/museum-art-quiz.html). The total collection spans over 5,000 years of human history and contains works from all over the world, but what choices are being made to decide what is put on its walls? As the [most visited museum in the United States](https://en.wikipedia.org/wiki/List_of_most-visited_museums), these choices shape the general public’s understanding of culture, eras, and artistic history. Through this project, we examine the Met’s collection at large, what part of it is on display, and discover if there are certain biases or patterns emerging from these choices.

We use data from the [Met's publicly available Open Access data set](https://www.metmuseum.org/hubs/open-access) which lists 502,913 objects of its total collection (around a third of the total). We count an object as "on view" if it has a gallery number in that data set, which includes 44,833 objects, or 8.9% of the data set.

{{chart q1 title="Fig. 1: Composition by Region and Time Period" question=""}}

Breaking down by region and time period, we see a global mix, but the most dominant regions represented are Europe post-1500 and North America post-1800. One of the more interesting groups is the Middle East & North Africa from before 1000 BCE, which we will investigate further.

However, this chart analyzes everything in the collection. Let's take a look at how this distribution changes when we look at only the objects on display.

{{chart q3 title="Fig. 2: Regions in Collection vs. On View"}}

Nearly every region makes up a bigger proportion of the collection than the galleries. The one glaring exception is the Middle East and North Africa, which makes up 10.8% of the collection, but nearly half of objects on view!

Switching to grouping by time period, we see a similar effect with objects before 1000 BCE over-represented in the galleries, relative to other time periods.

# The Met's Egyptian Expeditions

{{chart q10 title="Fig. 3: Objects on View by Department" question=""}}

This interest in the Middle East and North Africa before 1000 BCE is a result of the Met's long history with ancient Egypt. Looking at its Department of Egyptian Art, we see that while its collection is only the 7th largest, it has the most objects on view by far. A staggering 73.5% of its objects are on display, with 20,689 objects being the most of any department.

{{chart q11 title="Fig. 4: Source of Egyptian Art Collection" question=""}}

In 1906, [the Met established its Department of Egyptian Art](https://www.metmuseum.org/essays/the-egyptian-expedition-1906-1936), and the museum led and funded excavation of artifacts until 1936. They joined a [larger wave](https://news.harvard.edu/gazette/story/2023/01/new-bio-explores-times-scholarship-of-egyptologist-george-reisner/) of American institutions excavating in Egypt. Egypt had a system of *partage* under British colonial rule, which allowed foreign institutions to lead excavations in exchange for sharing artifacts with Egyptian Antiquities Service. Nearly half of its Egyptian art collection comes from excavations the museum directly led.

The excavation dates line up well with the Met's excavations. The largest spike is in 1920, when the museum's excavator discovered [a hidden room in the necropolis at Thebes](https://www.metmuseum.org/art/collection/search/545281), revealing untouched artifacts many of which they could send back home to New York.

<div class="images">
  <figure class="image-cell">
    <a href="https://www.metmuseum.org/art/collection/search/544509">
      <img src="/images/egypt_1910_necklace.jpg" alt="Menat necklace from Malqata" />
    </a>
    <figcaption><strong>1910:</strong> The Met begins excavations in Malqata, where Amenhotep III had built a festival city for celebrations.</figcaption>
  </figure>
  <figure class="image-cell">
    <a href="https://www.metmuseum.org/art/collection/search/545281">
      <img src="/images/egypt_1920_granary.jpg" alt="Model of a granary from the tomb of Meketre" />
    </a>
    <figcaption><strong>1920:</strong> The Met's excavator, Herbert Winlock, discovered a hidden room in the necropolis at Thebes, with almost perfectly preserved models of granaries and other rooms.</figcaption>
  </figure>
  <figure class="image-cell">
    <a href="https://www.metmuseum.org/art/collection/search/544442">
      <img src="/images/egypt_1926_sphinx.jpg" alt="Sphinx of Hatshepsut" />
    </a>
    <figcaption><strong>1926:</strong> The Met finds and reassembles granite sphinxes from Hatshepsut's temple at Deir el-Bahri, which had been smashed and dumped in a quarry.</figcaption>
  </figure>
</div>

{{chart q7 title="Fig. 5: Display Rate by Size and Material" question=""}}

Breaking the collection down by size and material shows how much Egyptian art shapes what's on view. Small ceramic objects under 5 cm are on view at 70.3%, but without Egyptian Art that drops to just 8.5%. Within the department, 92.5% of them are on display, mostly [scarabs](https://www.metmuseum.org/art/collection/search/553070) (placed by the hundreds in the gallery cases).

Within Egyptian Art, nearly every group of objects is mostly on view (except those with no listed size and uncommon material). The small objects are the ones most often on display. 92.5% of its 5,084 ceramic objects under 5 cm are on view. Most of these are scarabs, small amulets usually made of faience, a glazed ceramic. They're placed by the hundreds in the gallery cases.

The Egyptian Collection is a clear instance of the Met acquiring with a vision in mind. The Department was founded with the intent to directly excavate artifacts in Egypt, and as a result, they brought back artifacts with the intent to display them in their Egyptian Wing. That intent persists in the data today, with much of the Egyptian collection being acquired in that period and a majority of it still on display today.

# Large Collections Hidden Away 

Not all of the Met's collection was proactively acquired with a curated vision in mind. To see this, we take a look at the most commonly appearing artists in the Met's collection. Despite having large collections, nearly all of them entirely not on view. This is tied to the fact that nearly all of them are under the departments for Drawings and Prints or Photographs. Paper and photographs fade under light, so museums show them for a few months at a time and then [rotate them back into storage](https://harvardartmuseums.org/article/museum-speak-what-is-a-rotation). We see this with Walker Evans, the most credited artists in the Met, yet most of his works are negatives and transparencies, rather than his final photographs.

{{chart q5_modified title="Fig. 6: Collection Composition by Artist" question=""}}

Additionally, rather than the most prolific artists like Picasso or van Gogh, the top 20 are dominated by lesser known names and companies, like "W. Duke, Sons & Co." or "Kinney Brothers Tobacco Company". Many of these are trading card companies, and interestingly share a very similar acquisition story.

Jefferson R. Burdick collected trading cards and gave his collection to the Met beginning in 1947. Most of its objects are cards made by tobacco companies and date from the 1880s to the 1940s. 7 of the top 20 most named artists' collections are entirely the result of his 1981 gift to the Met, and later purchases paid for by his bequest (post-mortem). Burdick's contributions alone account for a staggering 7.8% of the entire museum's collection. By object count, he has the largest donor by a wide margin, 2.39x ahead of the next largest donor.

{{chart q12 title="Fig. 7: Acquisition Sources across Top 20 Artists" question=""}}

{{chart q14 title="Fig. 8: Most Common Donors in the Collection" question=""}}

Yet, looking at this Burdick collection, only 1 single card of the 39,213 is on display. *Tatooed Man from Stars Exhibit Cards series*, is the only card that the Met's curators have chosen to display in the galleries to the public. Interestingly, it is temporarily on display in the spring 2026 Costume Art exhibition in gallery 099, among fashion garments and paintings with unique clothing. Many visitors' eyes will have passed over this 5 3/8 × 3 3/8 in. postcard-sized card without realizing the 39,213 cards like it in the storage rooms of the Met's collection.

{{chart q13 title="Fig. 9: Inside the Burdick Collection" question=""}}

Through our investigation of the Met's collection, we see two sides of the coin in museum acquisition. In the case of ancient Egypt, the Met's collection was proactively acquired with intent, excavating and bringing back pieces with gallery in mind. In other cases, large volumes of the collection are donated graciously to the museum. However, having large volumes doesn't guarantee they'll be shown; it gives the Met more options to selectively curate from as they put together galleries and exhibitions. The Met's galleries are curated to tell a story, and the Met's collection is the library they draw from, not the story itself.