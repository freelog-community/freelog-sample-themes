import { ref } from "vue";
import { freelogApp } from "freelog-runtime";
import { storeToRefs } from "pinia";
import { useGlobalStore } from "@/store/global";
import { callLogin } from "@/api/freelog";
import { showToast } from "./common";

export const useCommon = {
  async getCollectionSubList(obj) {
    const { limit = 1_000, isShowDetailInfo = 1, sortType = 1 } = obj.options;

    let subTotal = 0;
    let subSkip = 0;
    let subTempData = [];
    const itemsToAdd = []; // 用于存储需要添加的项

    const fetchCollectionList = async () => {
      const subList = await freelogApp.getCollectionSubListByPage(obj.collectionID, {
        skip: subSkip,
        limit,
        isShowDetailInfo,
        sortType
      });

      const { dataList, totalItem } = subList.data.data;
      subTotal = totalItem;

      if (dataList?.length !== 0) {
        const ids = dataList.map(item => item.itemId).join();
        const statusInfo = await freelogApp.getCollectionSubAuthStatus(obj.collectionID, {
          itemIds: ids
        });

        if (statusInfo.data.data) {
          dataList.forEach(item => {
            const index = statusInfo.data.data.findIndex(
              resultItem => resultItem.itemId === item.itemId
            );
            if (index !== -1) {
              item.defaulterIdentityType = statusInfo.data.data[index].defaulterIdentityType;
            }

            item.updateDate = item.articleInfo.latestVersionReleaseDate;
            item.coverImages = obj.images;
            item.versionInfo = { exhibitProperty: item.articleInfo?.articleProperty };
            item.exhibitTitle = item.itemTitle;
            item.exhibitIntro = item.articleInfo.intro;
            item.albumName = obj.exhibitName;
            item.exhibitId = obj.collectionID;
            item.parentArticleType = obj.articleType;

            itemsToAdd.push({ exhibitId: item.exhibitId, itemId: item.itemId });
          });
        }
      }

      subTempData.push(...dataList);

      if (subTempData.length < subTotal) {
        subSkip += limit;
        await fetchCollectionList();
      } else {
        return {
          data: subTempData,
          itemsToAdd
        };
      }
    };

    return await fetchCollectionList();
  }
};

export const useGetList = () => {
  const playListData = ref({
    total: 0,
    listData: [],
    loading: false
  });

  const listData = ref({
    total: 0,
    listData: [],
    loading: false
  });

  // 防抖定时器
  let playListDebounceTimer = null;
  let listDebounceTimer = null;

  /** 获取歌单列表 */
  const getPlayList = async () => {
    playListData.value.loading = true;

    const queryParams = {
      articleResourceTypes: "歌单",
      isLoadVersionProperty: 1,
      limit: 100,
      skip: playListData.value.listData.length // 使用当前已加载数据的长度作为skip
    };

    if (
      playListData.value.listData.length !== 0 &&
      playListData.value.listData.length === playListData.value.total
    ) {
      playListData.value.loading = false;
      return;
    }

    const list = await freelogApp.getExhibitListByPage(queryParams);
    const { dataList, totalItem } = list.data.data;

    if (dataList.length !== 0) {
      const ids = dataList.map(item => item.exhibitId).join();

      const statusInfo = await freelogApp.getExhibitAuthStatus(ids);

      // 使用for...of确保顺序执行
      for (const item of dataList) {
        const index = statusInfo.data.data.findIndex(
          resultItem => resultItem.exhibitId === item.exhibitId
        );
        if (index !== -1) {
          item.defaulterIdentityType = statusInfo.data.data[index].defaulterIdentityType;
        }

        if (item.articleInfo.articleType === 3) {
          const res = await freelogApp.getCollectionSubListByPage(item.exhibitId, {
            sortType: -1,
            skip: 0,
            limit: 1_000,
            isShowDetailInfo: 1
          });

          item.collectionList = res.data.data;
        }
      }

      // 追加新数据而不是替换
      playListData.value.listData.push(...dataList);
      playListData.value.total = totalItem;
      playListData.value.loading = false;
    } else {
      playListData.value.loading = false;
    }
  };

  /** 带防抖的获取歌单列表 */
  const getPlayListWithDebounce = (delay = 200) => {
    if (playListDebounceTimer) {
      clearTimeout(playListDebounceTimer);
    }

    playListDebounceTimer = setTimeout(() => {
      getPlayList();
    }, delay);
  };

  /** 获取列表 */
  const getList = async params => {
    listData.value.loading = true;

    const queryParams = {
      articleResourceTypes: "音乐",
      isLoadVersionProperty: 1,
      limit: 100,
      skip: listData.value.listData.length, // 使用当前已加载数据的长度作为skip
      ...params
    };

    if (
      listData.value.listData.length !== 0 &&
      listData.value.listData.length === listData.value.total
    ) {
      listData.value.loading = false;
      return;
    }

    const list = await freelogApp.getExhibitListByPage(queryParams);
    const { dataList, totalItem } = list.data.data;

    if (dataList.length !== 0) {
      const ids = dataList.map(item => item.exhibitId).join();

      const statusInfo = await freelogApp.getExhibitAuthStatus(ids);

      // 使用for...of确保顺序执行
      for (const item of dataList) {
        const index = statusInfo.data.data.findIndex(
          resultItem => resultItem.exhibitId === item.exhibitId
        );
        if (index !== -1) {
          item.defaulterIdentityType = statusInfo.data.data[index].defaulterIdentityType;
        }

        if ([2, 3].includes(item.articleInfo.articleType)) {
          const res = await freelogApp.getCollectionSubListByPage(item.exhibitId, {
            sortType: -1,
            skip: 0,
            limit: 1_000,
            isShowDetailInfo: 1
          });

          item.collectionList = res.data.data;
        }
      }

      // 追加新数据而不是替换
      listData.value.listData.push(...dataList);
      listData.value.total = totalItem;
      listData.value.loading = false;
    } else {
      listData.value.loading = false;
    }
  };

  /** 带防抖的获取列表 */
  const getListWithDebounce = (params, delay = 200) => {
    if (listDebounceTimer) {
      clearTimeout(listDebounceTimer);
    }

    listDebounceTimer = setTimeout(() => {
      getList(params);
    }, delay);
  };

  // 清理定时器的方法
  const cleanup = () => {
    if (playListDebounceTimer) {
      clearTimeout(playListDebounceTimer);
      playListDebounceTimer = null;
    }
    if (listDebounceTimer) {
      clearTimeout(listDebounceTimer);
      listDebounceTimer = null;
    }
  };

  return {
    getPlayList,
    getPlayListWithDebounce,
    playListData: playListData.value,
    getList,
    getListWithDebounce,
    listData: listData.value,
    cleanup
  };
};

/**
 * 已签约展品：消费授权接口可能滞后，重拉一次；仍待授权时与合约「已授权」展示一致
 */
export async function resolveSignedExhibitAuth(exhibitId, authType, store) {
  if (authType !== 4 || !store?.userData?.isLogin || !exhibitId) {
    return authType;
  }
  try {
    const signStats = await freelogApp.getSignStatistics();
    const signed = signStats?.data?.data?.some(item => item.subjectId === exhibitId);
    if (!signed) return authType;

    const retry = await freelogApp.getExhibitAuthStatus(exhibitId);
    const retryType = retry?.data?.data?.[0]?.defaulterIdentityType;
    if (retryType === 0) return 0;
    if (retryType === 4) return 0;
    return retryType ?? authType;
  } catch {
    return authType;
  }
}

/** 详情页专辑/曲目锁标与本地授权、父专辑授权对齐 */
export function syncDetailAlbumAuthState(voiceInfo, collectionData, exhibitId, store) {
  if (!voiceInfo || !exhibitId) return;

  const exhibitKey = voiceInfo.exhibitId || exhibitId;
  const authorizedLocally =
    store.authIdList?.includes(exhibitKey) ||
    store.signedList?.some(s => s.exhibitId === exhibitKey && s.defaulterIdentityType === 0);

  if (authorizedLocally) {
    voiceInfo.defaulterIdentityType = 0;
  }

  if (voiceInfo.defaulterIdentityType === 0 && Array.isArray(collectionData) && collectionData.length) {
    collectionData.forEach(item => {
      if (item.defaulterIdentityType === 4) {
        item.defaulterIdentityType = 0;
      }
    });
  }
}

/** 授权 hook */
export const useMyAuth = {
  /** 获取签约列表 */
  async getSignedList() {
    const store = useGlobalStore();
    const { userData } = storeToRefs(store);

    // 用户未登录
    if (!userData.value.isLogin) {
      return;
    }

    const result = [];
    const signedList = await freelogApp.getSignStatistics();
    const idList = signedList.data.data.map(item => item.subjectId);
    if (!idList.length) {
      return;
    }

    const ids = idList.join();
    const [list, countList, statusList] = await Promise.all([
      freelogApp.getExhibitListById({ exhibitIds: ids, isLoadVersionProperty: 1 }),
      freelogApp.getExhibitSignCount(ids),
      freelogApp.getExhibitAuthStatus(ids)
    ]);
    idList.forEach(id => {
      const signedItem = list.data.data.find(item => item.exhibitId === id);
      if (!signedItem || signedItem.articleInfo.resourceType.includes("主题")) return;
      const countItem = countList.data.data.find(item => item.subjectId === id);
      const statusItem = statusList.data.data.find(item => item.exhibitId === id);
      result.push({
        ...signedItem,
        signCount: countItem.count,
        defaulterIdentityType: statusItem.defaulterIdentityType
      });
    });
    await store.setData({ key: "signedList", value: result });
  },

  /**
   * 获取授权
   * @param data 展品信息
   * @param play 授权成功是否播放
   */
  async getAuth(data, play = false) {
    const store = useGlobalStore();
    const { exhibitId, itemId } = data;
    const authResult = await freelogApp.addAuth(exhibitId, { immediate: true });
    const { status } = authResult;
    if (status !== 0) return;
    data.defaulterIdentityType = 0;

    // 同步收藏列表、签约列表、播放列表相应展品的授权状态，更新授权列表
    const { collectionList, signedList, playList, authIdList } = store;
    signedList.unshift(data);

    // 查找并更新 collectionList 中所有 exhibitId 匹配的元素
    const collectionItems = collectionList.filter(item => item.exhibitId === exhibitId);
    collectionItems.forEach(item => {
      item.defaulterIdentityType = 0;
    });

    // 查找并更新 playList 中所有 exhibitId 匹配的元素
    const playItems = playList.filter(item => item.exhibitId === exhibitId);
    playItems.forEach(item => {
      item.defaulterIdentityType = 0;
    });

    authIdList.push(exhibitId);

    // 等待所有状态更新完成
    await Promise.all([
      store.setData({ key: "collectionList", value: collectionList }),
      store.setData({ key: "signedList", value: signedList }),
      store.setData({ key: "playList", value: playList }),
      store.setData({ key: "authIdList", value: authIdList })
    ]);

    if (play) {
      useMyPlay.addToPlayList({ exhibitId, itemId });
      freelogApp.setUserData("music-playingId", { exhibitId, itemId });

      // 已授权未获取 url
      const url = itemId
        ? await freelogApp.getCollectionSubFileStream(exhibitId, {
            itemId,
            returnUrl: true
          })
        : await freelogApp.getExhibitFileStream(exhibitId, { returnUrl: true });

      data.url = url;
      store.setData({ key: "playingInfo", value: data });
      store.setData({ key: "playing", value: true });
    }
  }
};

/** 收藏 hook */
export const useMyCollection = {
  /** 获取收藏列表 */
  async getCollectionList() {
    const store = useGlobalStore();
    const { userData } = storeToRefs(store);
    if (!userData.value.isLogin) return;

    const result = [];
    const idList = store.collectionIdList;
    console.log("idList", idList);
    if (!idList.length) {
      await store.setData({ key: "collectionList", value: [] });
      return;
    }

    for (const item of idList) {
      if (item.itemId) {
        const [list, subInfo, subStatusList] = await Promise.all([
          freelogApp.getExhibitListById({ exhibitIds: item.exhibitId, isLoadVersionProperty: 1 }),
          freelogApp.getCollectionSubById(item.exhibitId, { itemId: item.itemId }),
          freelogApp.getCollectionSubAuthStatus(item.exhibitId, { itemIds: item.itemId })
        ]);
        result.push({
          ...subInfo.data.data,
          onlineStatus: list.data?.data?.[0]?.onlineStatus,
          coverImages: list.data?.data?.[0]?.coverImages,
          versionInfo: { exhibitProperty: subInfo.data.data.articleInfo?.articleProperty },
          defaulterIdentityType: subStatusList.data.data[0].defaulterIdentityType,
          albumName: list.data.data[0].exhibitTitle,
          parentArticleType: list.data.data[0].articleInfo?.articleType
        });
      } else {
        // console.log("item", item);
        const [list, statusList] = await Promise.all([
          freelogApp.getExhibitListById({
            exhibitIds: item.exhibitId || item.id,
            isLoadVersionProperty: 1
          }),
          freelogApp.getExhibitAuthStatus(item.exhibitId)
        ]);

        // console.log("listData", list);
        if ([2, 3].includes(list.data.data[0].articleInfo?.articleType)) {
          const subList = await freelogApp.getCollectionSubListByPage(item.exhibitId, {
            sortType: -1,
            skip: 0,
            limit: 1_000,
            isShowDetailInfo: 1
          });

          result.push({
            ...list.data.data[0],
            defaulterIdentityType: statusList.data.data[0].defaulterIdentityType,
            totalItem: subList.data.data?.totalItem
          });
        } else {
          result.push({
            ...list.data.data[0],
            defaulterIdentityType: statusList.data.data[0].defaulterIdentityType
          });
        }
      }
    }

    await store.setData({ key: "collectionList", value: result });
  },

  /** 判断当前展品是否已被收藏 */
  ifExist(obj) {
    const store = useGlobalStore();

    return store.collectionIdList
      .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
      .includes(`${obj.exhibitId}${obj.itemId ?? ""}`);
  },

  /** 操作收藏（如未收藏则收藏，反之取消收藏） */
  async operateCollect(data) {
    const store = useGlobalStore();
    if (!store.userData.isLogin) {
      callLogin();
      return;
    }

    const { exhibitId, itemId } = data;

    const collectionIdList = [...store.collectionIdList];
    const combineCollectionIdList = store.collectionIdList.map(
      i => `${i.exhibitId}${i.itemId ?? ""}`
    );
    const collectionList = [...(store.collectionList || [])];

    const isCollected = combineCollectionIdList.includes(`${exhibitId}${itemId ?? ""}`);
    if (isCollected) {
      // 取消收藏
      const idIndex = combineCollectionIdList.findIndex(
        item => item === `${exhibitId}${itemId ?? ""}`
      );
      if (idIndex !== -1) {
        collectionIdList.splice(idIndex, 1);
      }
      const index = collectionList.findIndex(
        item => `${item.exhibitId}${item.itemId ?? ""}` === `${exhibitId}${itemId ?? ""}`
      );
      if (index !== -1) {
        collectionList.splice(index, 1);
      }
    } else {
      // 收藏
      // 确认parentArticleType
      const parentArticleType = await freelogApp.getExhibitById(exhibitId, {
        isLoadVersionProperty: 1
      });

      collectionIdList.unshift({ exhibitId, itemId });
      collectionList.unshift({
        ...data,
        parentArticleType: parentArticleType.data.data.articleInfo.articleType
      });
    }

    const res = await freelogApp.setUserData("music-collectionIdList", collectionIdList);
    if (res.data.msg === "success") {
      // 等待 store 更新完成
      await store.setData({ key: "collectionIdList", value: collectionIdList });
      await store.setData({ key: "collectionList", value: collectionList });

      // 显示操作结果提示
      showToast(isCollected ? "取消收藏成功" : "收藏成功");
    } else {
      showToast("操作失败");
    }
  }
};

export const useMyPlay = {
  /** 获取播放列表数据 */
  async getPlayList() {
    const store = useGlobalStore();
    const playIdList = store.playIdList;
    store.setData({ key: "playListLoading", value: true });

    const result = [];
    if (!playIdList.length) {
      store.setData({ key: "playList", value: [] });
      store.setData({ key: "playListLoading", value: false });
      return;
    }

    const playIdListCopy = [...playIdList];

    try {
      for (let item of playIdListCopy) {
        if (item.itemId) {
          const [list, subInfo, subStatusList] = await Promise.all([
            freelogApp.getExhibitListById({ exhibitIds: item.exhibitId, isLoadVersionProperty: 1 }),
            freelogApp.getCollectionSubById(item.exhibitId, { itemId: item.itemId }),
            freelogApp.getCollectionSubAuthStatus(item.exhibitId, { itemIds: item.itemId })
          ]);
          const subData = subInfo?.data?.data;
          const listItem = list?.data?.data?.[0];
          if (!subData || !listItem) {
            console.warn("[getPlayList] skip invalid collection item", item);
            continue;
          }
          result.push({
            ...subData,
            coverImages: listItem.coverImages,
            versionInfo: { exhibitProperty: subData.articleInfo?.articleProperty },
            defaulterIdentityType: subStatusList?.data?.data?.[0]?.defaulterIdentityType,
            albumName: listItem.exhibitName,
            parentArticleType: listItem.articleInfo?.articleType
          });
        } else {
          const [list, statusList] = await Promise.all([
            freelogApp.getExhibitListById({
              exhibitIds: item.exhibitId || item,
              isLoadVersionProperty: 1
            }),
            freelogApp.getExhibitAuthStatus(item.exhibitId)
          ]);
          const listItem = list?.data?.data?.[0];
          if (!listItem) {
            console.warn("[getPlayList] skip invalid exhibit", item);
            continue;
          }
          if ([2, 3].includes(listItem.articleInfo?.articleType)) {
            const params = {
              collectionID: listItem.exhibitId,
              exhibitName: listItem.exhibitName,
              images: listItem.coverImages,
              options: {
                limit: 1_000,
                isShowDetailInfo: 1
              },
              parentArticleType: listItem.articleInfo?.articleType
            };

            const { data, itemsToAdd } = await useCommon.getCollectionSubList(params);
            playIdList.push(...itemsToAdd);
            result.push(...data);

            const removeIndex = playIdList.findIndex(
              playItem =>
                `${playItem.exhibitId}${playItem.itemId ?? ""}` === `${listItem.exhibitId}`
            );
            if (removeIndex !== -1) {
              playIdList.splice(removeIndex, 1);
            }
          } else {
            result.push({
              ...listItem,
              defaulterIdentityType: statusList?.data?.data?.[0]?.defaulterIdentityType
            });
          }
        }
      }

      if (store.userData.isLogin) {
        freelogApp.setUserData("music-playIdList", playIdList);
      } else {
        localStorage.setItem("music-playIdList", JSON.stringify(playIdList));
      }

      store.setData({ key: "playList", value: result });
    } catch (error) {
      console.error("[getPlayList] failed", error);
      store.setData({ key: "playList", value: result });
    } finally {
      store.setData({ key: "playListLoading", value: false });
    }
  },

  /** 判断当前展品是否已存在播放列表中 */
  ifExist(obj) {
    const store = useGlobalStore();

    if (!store.userData.isLogin) {
      // 未登录时播放列表取本地
      // const list = localStorage.getItem("music-playIdList") || "[]";
      // const playIdList = JSON.parse(list);
      return store.playIdList
        .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
        .includes(`${obj.exhibitId}${obj.itemId ?? ""}`);
      // return playIdList
      //   .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
      //   .includes(`${obj.exhibitId}${obj.itemId ?? ""}`);
    } else {
      // 已登录时播放列表取用户数据
      return store.playIdList
        .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
        .includes(`${obj.exhibitId}${obj.itemId ?? ""}`);
    }
  },

  /** 加入播放列表 */
  async addToPlayList(obj, callback) {
    const store = useGlobalStore();

    if (!store.userData.isLogin) {
      // 未登录时存在本地
      const list = localStorage.getItem("music-playIdList") || "[]";
      let playIdList = JSON.parse(list);

      if (obj.itemId) {
        if (
          playIdList
            .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
            .includes(`${obj.exhibitId}${obj.itemId ?? ""}`)
        ) {
          return;
        }

        playIdList.push(obj);
      } else {
        const hasDuplicateId = playIdList.findIndex(i => i.exhibitId === obj.exhibitId);

        if (obj.type === "PLAY_ADD_TO_PLAYLIST") {
          // 已在播放列表中（如自动切歌），无需重复刷新列表
          if (hasDuplicateId !== -1) {
            return;
          }
          playIdList.push(obj);
        } else {
          // 如果有重复的 exhibitId，则先移除它
          if (hasDuplicateId !== -1) {
            playIdList = playIdList.filter(item => item.exhibitId !== obj.exhibitId);
          }

          // 将新的对象添加到列表开头
          playIdList.push(obj);

          if (obj.type !== "PLAY_ALBUM_ADD_TO_PLAYLIST") {
            showToast("添加成功");
          }
        }
      }

      localStorage.setItem("music-playIdList", JSON.stringify(playIdList));
      store.setData({ key: "playIdList", value: playIdList });
      callback && callback();
      useMyPlay.getPlayList();
    } else {
      // 已登录时存在用户数据
      let playIdList = store.playIdList;

      if (obj.itemId) {
        if (
          playIdList
            .map(i => `${i.exhibitId}${i.itemId ?? ""}`)
            .includes(`${obj.exhibitId}${obj.itemId ?? ""}`)
        ) {
          return;
        }

        playIdList.push(obj);
      } else {
        // const hasDuplicateId = playIdList.findIndex(i => i.exhibitId === obj.exhibitId);

        // // 单个音乐
        // if (obj.type === "PLAY_ADD_TO_PLAYLIST") {
        //   // 如果没有重复的 exhibitId，则添加到列表开头
        //   if (hasDuplicateId === -1) {
        //     playIdList.unshift(obj);
        //   }
        // }
        // // 合集音乐
        // else if (obj.type === "PLAY_ALBUM_ADD_TO_PLAYLIST") {
        //   if (hasDuplicateId !== -1) {
        //     playIdList = playIdList.filter(item => item.exhibitId !== obj.exhibitId);
        //   }
        //   playIdList.unshift(obj);
        // } else {
        //   // 如果有重复的 exhibitId，则先移除它
        //   if (hasDuplicateId !== -1) {
        //     playIdList = playIdList.filter(item => item.exhibitId !== obj.exhibitId);
        //   }
        //   // 无论是否有重复，都将新的对象添加到列表开头
        //   playIdList.unshift(obj);
        //   showToast("添加成功");
        // }

        const hasDuplicateId = playIdList.findIndex(i => i.exhibitId === obj.exhibitId);

        if (obj.type === "PLAY_ADD_TO_PLAYLIST") {
          // 已在播放列表中（如自动切歌），无需重复刷新列表
          if (hasDuplicateId !== -1) {
            return;
          }
          playIdList.push(obj);
        } else {
          // 如果有重复的 exhibitId，则先移除它
          if (hasDuplicateId !== -1) {
            playIdList = playIdList.filter(item => item.exhibitId !== obj.exhibitId);
          }

          // 将新的对象添加到列表开头
          playIdList.push(obj);

          if (obj.type !== "PLAY_ALBUM_ADD_TO_PLAYLIST") {
            showToast("添加成功");
          }
        }
      }

      const res = await freelogApp.setUserData("music-playIdList", playIdList);

      if (res.data.msg === "success") {
        store.setData({ key: "playIdList", value: playIdList });
        callback && callback();
        useMyPlay.getPlayList();
      } else {
        showToast("加入播放列表失败");
      }
    }
  },

  /** 移出播放列表 */
  async removeFromPlayList(id, itemId) {
    const store = useGlobalStore();
    const { playing, playingInfo } = store;

    if (!store.userData.isLogin) {
      // 未登录时取本地
      const list = localStorage.getItem("music-playIdList") || "[]";
      const playIdList = JSON.parse(list);
      const idIndex = playIdList.findIndex(
        item => `${item.exhibitId}${item.itemId ?? ""}` === `${id}${itemId ?? ""}`
      );
      playIdList.splice(idIndex, 1);
      localStorage.setItem("music-playIdList", JSON.stringify(playIdList));

      const playList = store.playList;
      const index = playList.findIndex(
        item => `${item.exhibitId}${item.itemId ?? ""}` === `${id}${itemId ?? ""}`
      );
      playList.splice(index, 1);

      store.setData({ key: "playIdList", value: playIdList });
      store.setData({ key: "playList", value: playList });

      if (id !== playingInfo?.exhibitId) return;
      if (playing) {
        // 如果移出的声音是当前正在播放的声音，自动播放列表中的下一个声音
        useMyPlay.playOrPause(playList[index]);
      } else {
        // 如果移出的声音是当前正在暂停的声音，将播放中的声音信息置空
        store.setData({ key: "playingInfo", value: null });
      }
    } else {
      // 已登录时取用户数据
      const playIdList = store.playIdList;

      const index = playIdList.findIndex(
        item => `${item.exhibitId}${item.itemId ?? ""}` === `${id}${itemId ?? ""}`
      );

      playIdList.splice(index, 1);
      const res = await freelogApp.setUserData("music-playIdList", playIdList);

      if (res.data.msg === "success") {
        const playList = store.playList;
        const index = playList.findIndex(
          item => `${item.exhibitId}${item.itemId ?? ""}` === `${id}${itemId ?? ""}`
        );
        playList.splice(index, 1);

        store.setData({ key: "playIdList", value: playIdList });
        store.setData({ key: "playList", value: playList });

        if (id !== playingInfo?.exhibitId) return;
        if (playing) {
          // 如果移出的声音是当前正在播放的声音，自动播放列表中的下一个声音
          useMyPlay.playOrPause(playList[index]);
        } else {
          // 如果移出的声音是当前正在暂停的声音，将播放中的声音信息置空
          store.setData({ key: "playingInfo", value: null });
        }
      } else {
        showToast("操作失败");
      }
    }
  },

  /** 清空播放列表 */
  async clearPlayList() {
    const store = useGlobalStore();

    if (!store.userData.isLogin) {
      // 未登录时取本地
      localStorage.setItem("music-playIdList", "[]");
      store.setData({ key: "playIdList", value: [] });
      store.setData({ key: "playList", value: [] });
      store.setData({ key: "playing", value: false });
      store.setData({ key: "playingInfo", value: null });
    } else {
      // 已登录时取用户数据
      const res = await freelogApp.setUserData("music-playIdList", []);
      if (res.data.msg === "success") {
        store.setData({ key: "playIdList", value: [] });
        store.setData({ key: "playList", value: [] });
        store.setData({ key: "playing", value: false });
        store.setData({ key: "playingInfo", value: null });
      } else {
        showToast("清空列表失败");
      }
    }
  },

  /** 播放 */
  async playOrPause(exhibit, type = "normal", callback) {
    const store = useGlobalStore();

    if (!exhibit) {
      store.setData({ key: "playing", value: false });
      store.setData({ key: "playingInfo", value: null });
      return;
    }

    const { initUrl, playingInfo, playing } = store;

    if (initUrl) {
      setTimeout(() => {
        store.setData({ key: "initUrl", value: null });
      }, 0);
    } else if (initUrl === "") {
      // 部分设备（已知部分 ios）上无法直接播放音频，需要先使用任意 url 初始化播放器，才可播放音频
      store.setData({
        key: "initUrl",
        value: "https://default-resource.freelog.cn/default.mp3"
      });
      this.playOrPause(exhibit, type, callback);
      return;
    }

    const { defaulterIdentityType, url, exhibitId, itemId } = exhibit;
    if (playingInfo && defaulterIdentityType === 0 && url) {
      const { exhibitId: id, url: playingUrl, itemId: playingItemId } = playingInfo;
      const sameTrack =
        exhibitId === id && (itemId ?? "") === (playingItemId ?? "") && playingUrl === url;
      if (sameTrack && playing && type === "normal") {
        store.setData({ key: "playing", value: false });
        return;
      }
      if (sameTrack && !playing && playingUrl && type === "normal") {
        store.setData({ key: "playing", value: true });
        return;
      }
    }

    if (![0, 4].includes(defaulterIdentityType)) {
      // 授权链异常
      if (type !== "normal") {
        // 自动按播放列表顺序播放时，直接播放列表中的下一首
        useMyPlay[type](exhibit);
      } else {
        // 非按顺序播放时，弹出提示
        // showToast("授权链异常");
        showToast("作品异常，无法访问");
      }
      return;
    } else if (defaulterIdentityType === 4) {
      // 未授权
      await useMyAuth.getAuth(exhibit, true);
      callback && callback();
      return;
    } else if (!url) {
      // 已授权未获取 url
      const url = itemId
        ? await freelogApp.getCollectionSubFileStream(exhibitId, {
            itemId,
            returnUrl: true
          })
        : await freelogApp.getExhibitFileStream(exhibitId, { returnUrl: true });
      exhibit.url = url;
    }
    await useMyPlay.addToPlayList({ exhibitId, itemId, type: "PLAY_ADD_TO_PLAYLIST" });
    store.setData({ key: "playingInfo", value: exhibit });
    store.setData({ key: "playing", value: true });
    store.setData({ key: "playerShowStatus", value: true });
    freelogApp.setUserData("music-playingId", { exhibitId, itemId });
    callback && callback();
  },

  /** 获取播放数据 */
  async getPlayingInfo(id) {
    const store = useGlobalStore();
    const [info, statusInfo, url] = await Promise.all([
      freelogApp.getExhibitById(id, { isLoadVersionProperty: 1 }),
      freelogApp.getExhibitAuthStatus(id),
      freelogApp.getExhibitFileStream(id, { returnUrl: true })
    ]);
    info.data.data.defaulterIdentityType = statusInfo.data.data[0].defaulterIdentityType;
    info.data.data.url = url;
    store.setData({ key: "playingInfo", value: info.data.data });
  },

  /** 上一首 */
  preVoice(data) {
    const store = useGlobalStore();
    let preVoiceInfo = null;
    const { playList, playingInfo, playMode } = store;
    const id = data
      ? `${data.exhibitId}${data.itemId ?? ""}`
      : `${playingInfo?.exhibitId}${playingInfo?.itemId ?? ""}`;
    const index = playList.findIndex(item => `${item.exhibitId}${item.itemId ?? ""}` === id);

    if (["NORMAL", "REPEAT-ALL", "REPEAT-ONE"].includes(playMode)) {
      if (index === 0) {
        preVoiceInfo = playList[playList.length - 1];
      } else {
        preVoiceInfo = playList[index - 1];
      }
    } else if (data) {
      preVoiceInfo = data;
    } else if (index >= 0) {
      preVoiceInfo = playList[index];
    }

    useMyPlay.playOrPause(preVoiceInfo, "preVoice");
  },

  /** 下一首 */
  nextVoice(data) {
    const store = useGlobalStore();
    let nextVoiceInfo = null;
    const { playList, playingInfo, playMode } = store;
    const id = data
      ? `${data.exhibitId}${data.itemId ?? ""}`
      : `${playingInfo?.exhibitId}${playingInfo?.itemId ?? ""}`;
    const index = playList.findIndex(item => `${item.exhibitId}${item.itemId ?? ""}` === id);

    if (["NORMAL", "REPEAT-ALL", "REPEAT-ONE"].includes(playMode)) {
      if (index === playList.length - 1) {
        nextVoiceInfo = playList[0];
      } else {
        nextVoiceInfo = playList[index + 1];
      }
    } else if (data) {
      nextVoiceInfo = data;
    } else if (index >= 0) {
      nextVoiceInfo = playList[index];
    }

    useMyPlay.playOrPause(nextVoiceInfo, "nextVoice");
  }
};
